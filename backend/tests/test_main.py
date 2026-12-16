import pytest
import pandas as pd
import os
import re
from fastapi.testclient import TestClient
from backend.main import app
from backend.app.core.security import get_password_hash, verify_password
from backend.app.services.text_to_sql_service import text_to_sql_service
from backend.app.services.cleaning_service import cleaning_service

client = TestClient(app)

# 1. Healthcheck Route Test
def test_health_check():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"

# 2. Hashing and Verification Tests
def test_password_security():
    password = "SecurePassword123!"
    hashed = get_password_hash(password)
    assert hashed != password
    assert verify_password(password, hashed) is True
    assert verify_password("wrong_pass", hashed) is False

# 3. SQL Query Validation (Text-to-SQL security)
def test_text_to_sql_validation():
    # Safe queries
    assert text_to_sql_service.validate_sql('SELECT * FROM dataset_data_1 LIMIT 5') is True
    assert text_to_sql_service.validate_sql('WITH cte AS (SELECT id FROM t) SELECT * FROM cte') is True
    
    # Destructive/Mutating queries
    assert text_to_sql_service.validate_sql('DROP TABLE users') is False
    assert text_to_sql_service.validate_sql('DELETE FROM users WHERE id = 1') is False
    assert text_to_sql_service.validate_sql('INSERT INTO users (email) VALUES ("test@test.com")') is False
    assert text_to_sql_service.validate_sql('UPDATE users SET role = "Admin"') is False
    assert text_to_sql_service.validate_sql('SELECT * FROM users; DROP TABLE users') is False

# 4. Data Cleaning Engine Test
def test_cleaning_service(tmp_path):
    # Create mock dirty CSV
    df_dirty = pd.DataFrame({
        "order_date": ["2026-01-01", "2026-01-02", "2026-01-02", None],  # Duplicate, missing
        "sales": [100.0, 150.0, 150.0, 200.0],                          # Duplicate
        "profit": [20.0, 30.0, 30.0, None],                             # Duplicate, missing
        "product": ["Widget A", "Widget B", "Widget B", "Widget C"]      # Duplicate
    })
    
    csv_path = os.path.join(tmp_path, "dirty_data.csv")
    df_dirty.to_csv(csv_path, index=False)
    
    cleaned_df, report = cleaning_service.analyze_and_clean(csv_path)
    
    # Duplicate row should be removed
    assert report["duplicate_rows"] == 1
    assert len(cleaned_df) == 3
    
    # Missing values should be filled/imputed
    assert report["missing_values"].get("profit") == 1
    assert cleaned_df["profit"].isna().sum() == 0
    
    # Column names normalized to lower snake_case
    assert "order_date" in cleaned_df.columns
    assert "sales" in cleaned_df.columns

# 5. Report generation runs through the Celery task (inline in eager mode)
def test_generate_report_task(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)  # uploads/ and exports/ are written to the working dir
    sample_csv = os.path.join(os.path.dirname(__file__), "..", "..", "demo", "sales_sample_small.csv")

    with TestClient(app) as c:  # context manager runs startup (tables + admin seed)
        login = c.post("/api/auth/login", json={
            "email": "admin@aiconsultant.com", "password": "AdminPass123!"
        })
        assert login.status_code == 200
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        with open(sample_csv, "rb") as f:
            upload = c.post("/api/datasets/upload", headers=headers,
                            data={"name": "sales"}, files={"file": ("sales.csv", f, "text/csv")})
        assert upload.status_code == 201
        dataset_id = upload.json()["id"]

        queued = c.post(f"/api/reports/{dataset_id}/generate", headers=headers)
        assert queued.status_code == 202
        task = queued.json()
        assert task["status"] == "SUCCESS", task
        assert task["report_id"]

        pdf = c.get(f"/api/reports/download/pdf/{task['report_id']}", headers=headers)
        assert pdf.status_code == 200
        assert pdf.content.startswith(b"%PDF")

        missing = c.post("/api/reports/999999/generate", headers=headers)
        assert missing.status_code == 404


def _signed_in(c):
    login = c.post("/api/auth/login", json={"email": "admin@aiconsultant.com", "password": "AdminPass123!"})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _upload_sample(c, headers, name, filename="sales.csv"):
    sample_csv = os.path.join(os.path.dirname(__file__), "..", "..", "demo", "sales_sample_small.csv")
    with open(sample_csv, "rb") as f:
        return c.post("/api/datasets/upload", headers=headers, data={"name": name}, files={"file": (filename, f, "text/csv")})


# 6. Uploads: hostile names can't reach SQL or the file system, and each upload gets its own table
def test_upload_names_are_sanitized(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    with TestClient(app) as c:
        headers = _signed_in(c)
        first = _upload_sample(c, headers, 'Q1 "sales"; DROP TABLE users', filename="../../escape.csv")
        second = _upload_sample(c, headers, 'Q1 "sales"; DROP TABLE users')
        assert first.status_code == 201 and second.status_code == 201
        t1, t2 = first.json()["dynamic_table_name"], second.json()["dynamic_table_name"]
        assert re.fullmatch(r"dataset_data_[a-z0-9_]+", t1)
        assert t1 != t2
        assert os.path.dirname(os.path.realpath(first.json()["storage_path"])) == os.path.realpath(tmp_path / "uploads")


# 7. Deleting a dataset really drops its table (the DROP used to be rolled back)
def test_delete_drops_table(tmp_path, monkeypatch):
    from sqlalchemy import inspect
    from backend.app.core.database import engine

    monkeypatch.chdir(tmp_path)
    with TestClient(app) as c:
        headers = _signed_in(c)
        ds = _upload_sample(c, headers, "to delete").json()
        assert inspect(engine).has_table(ds["dynamic_table_name"])
        assert c.delete(f"/api/datasets/{ds['id']}", headers=headers).status_code == 204
        assert not inspect(engine).has_table(ds["dynamic_table_name"])


# 8. Cached analytics: same answers, and callers can't change the cached copy
def test_cached_analytics_are_stable(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    with TestClient(app) as c:
        headers = _signed_in(c)
        ds = _upload_sample(c, headers, "cache check").json()["id"]

        first = c.get(f"/api/analytics/{ds}/summary", headers=headers).json()
        first["kpis"]["total_revenue"] = -1  # mutating a response must not touch the cache
        second = c.get(f"/api/analytics/{ds}/summary", headers=headers).json()
        assert second["kpis"]["total_revenue"] > 0

        body = {"target_column": "sales", "date_column": "order_date", "modifiers": {"price": -10, "marketing": 40, "discount": 5}}
        sim = c.post(f"/api/analytics/{ds}/simulate", headers=headers, json=body).json()
        multiplier = (1 + -0.10 * -1.5) * 0.90 * (1 + 0.40 * 0.25) * (1 - 0.05) * 0.95
        assert abs(sim["simulated_sum"] - sim["original_sum"] * multiplier) < 1e-6 * sim["original_sum"]
        assert sum(p["value"] for p in sim["original_series"]) == pytest.approx(sim["original_sum"])


# 9. Text-to-SQL guard: the LLM's SQL may only read the dataset's own table
def test_sql_guard_blocks_injection():
    table = "dataset_data_sales_ab12cd34"
    allowed = [table]
    v = lambda sql: text_to_sql_service.validate_sql(sql, allowed_tables=allowed)
    assert v(f'SELECT product, SUM(sales) FROM "{table}" GROUP BY product')
    assert v(f'WITH m AS (SELECT * FROM "{table}") SELECT * FROM m')
    assert v(f'SELECT REPLACE(product, \'a\', \'b\') FROM "{table}"')
    assert not v("SELECT email, hashed_password FROM users")
    assert not v(f'SELECT * FROM "{table}" UNION ALL SELECT email, hashed_password FROM users')
    assert not v(f'SELECT * FROM "{table}" WHERE sales > (SELECT count(*) FROM users)')
    assert not v("SELECT * FROM public.users")
    assert not v(f'SELECT * INTO stolen FROM "{table}"')
    assert not v(f'WITH gone AS (DELETE FROM "{table}" RETURNING *) SELECT * FROM gone')
    assert not v("SELECT pg_sleep(600)")
    assert not v("SELECT pg_read_file('/etc/passwd')")


# 10. Production mode refuses default or weak secrets
def test_production_refuses_weak_secrets():
    from backend.app.core.config import Settings, check_production_settings

    strong = {"JWT_SECRET": "x" * 64, "INITIAL_ADMIN_PASSWORD": "a-long-admin-password"}
    check_production_settings(Settings(ENVIRONMENT="development"))  # defaults are fine locally
    check_production_settings(Settings(ENVIRONMENT="production", **strong))
    for weak in ({"JWT_SECRET": "change-me"}, {"INITIAL_ADMIN_PASSWORD": "AdminPass123!"}, {"JWT_SECRET": "short"}):
        with pytest.raises(RuntimeError):
            check_production_settings(Settings(ENVIRONMENT="production", **{**strong, **weak}))


# 11. Sign-up can't choose its own role
def test_register_ignores_requested_role(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    with TestClient(app) as c:
        res = c.post("/api/auth/register", json={
            "email": "mallory@example.com", "password": "Password123!", "name": "Mallory", "role": "Admin"})
        assert res.status_code == 201
        assert res.json()["role"] == "Viewer"
        token = c.post("/api/auth/login", json={"email": "mallory@example.com", "password": "Password123!"}).json()["access_token"]
        assert c.get("/api/admin/users", headers={"Authorization": f"Bearer {token}"}).status_code == 403
