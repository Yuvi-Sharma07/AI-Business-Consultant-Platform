import pytest
import pandas as pd
import os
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
    sample_csv = os.path.join(os.path.dirname(__file__), "..", "..", "sales_data_sample.csv")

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
