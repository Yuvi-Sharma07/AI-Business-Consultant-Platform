"""Records real API responses for the static live demo.

Runs the backend in-process on a temporary SQLite database, loads the demo
dataset, calls every endpoint the frontend uses, and writes:

  frontend/src/demo/seed.json        responses the in-browser mock API serves
  frontend/public/demo/report.pdf    a real generated executive brief
  frontend/public/demo/report.pptx   the matching slide deck

Run from the repository root:  python backend/scripts/export_demo_seed.py
"""
import json
import os
import shutil
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEMO_CSV = os.path.join(ROOT, "demo", "retail_sales_2024_2025.csv")
SEED_OUT = os.path.join(ROOT, "frontend", "src", "demo", "seed.json")
FILES_OUT = os.path.join(ROOT, "frontend", "public", "demo")

work_dir = tempfile.mkdtemp(prefix="demo_seed_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(work_dir, 'demo.db')}"
os.environ["CELERY_TASK_ALWAYS_EAGER"] = "true"
os.environ["DEMO_DATASET_PATH"] = DEMO_CSV
os.environ.pop("GEMINI_API_KEY", None)  # use the built-in parser, as the demo does
os.environ.pop("OPENAI_API_KEY", None)
sys.path.insert(0, ROOT)
os.chdir(work_dir)  # uploads/ and exports/ are written to the working directory

from fastapi.testclient import TestClient  # noqa: E402
from backend.main import app  # noqa: E402

# One question per intent the rule-based parser recognises, for each metric.
QUESTIONS = {
    "product|revenue": "Top products by revenue",
    "product|profit": "Top products by profit",
    "region|revenue": "Which region generated maximum revenue?",
    "region|profit": "Which region generated the most profit?",
    "trend|revenue": "Monthly revenue trend",
    "trend|profit": "Monthly profit trend",
    "other|revenue": "Show me the data",
}


def main():
    with TestClient(app) as c:
        def ok(resp):
            assert resp.status_code < 400, resp.text
            return resp.json()

        token = ok(c.post("/api/auth/login", json={
            "email": "admin@aiconsultant.com", "password": "AdminPass123!"}))["access_token"]
        h = {"Authorization": f"Bearer {token}"}

        # A few colleagues so the admin screens have content
        for email, name, role in [
            ("priya.analyst@aiconsultant.com", "Priya Mehta", "Business Analyst"),
            ("arjun.manager@aiconsultant.com", "Arjun Rao", "Manager"),
            ("sara.viewer@aiconsultant.com", "Sara Khan", "Viewer"),
        ]:
            new_user = ok(c.post("/api/auth/register", json={
                "email": email, "password": "DemoPass123!", "name": name}))
            ok(c.put(f"/api/admin/users/{new_user['id']}", headers=h, json={"role": role}))

        dataset = ok(c.get("/api/datasets", headers=h))[0]
        ds = dataset["id"]
        schema = dataset["schema_definition"]
        numeric = [col for col, t in schema.items() if t in ("FLOAT", "INTEGER")]
        dates = [col for col, t in schema.items() if t == "TIMESTAMP"]

        forecasts = {}
        for target in numeric:
            for date_col in dates:
                for periods in (3, 6, 12, 24):
                    forecasts[f"{target}|{date_col}|{periods}"] = ok(c.post(
                        f"/api/analytics/{ds}/forecast", headers=h,
                        json={"target_column": target, "date_column": date_col, "periods": periods}))

        # The simulator is plain arithmetic on the monthly totals, so the demo
        # recomputes it in the browser from these base series.
        monthly = {}
        for target in numeric:
            for date_col in dates:
                monthly[f"{target}|{date_col}"] = ok(c.post(
                    f"/api/analytics/{ds}/simulate", headers=h,
                    json={"target_column": target, "date_column": date_col, "modifiers": {}}))["original_series"]

        queries = {key: ok(c.post(f"/api/analytics/{ds}/query", headers=h, json={"question": q}))
                   for key, q in QUESTIONS.items()}

        task = ok(c.post(f"/api/reports/{ds}/generate", headers=h))
        report = next(r for r in ok(c.get("/api/reports", headers=h)) if r["id"] == task["report_id"])
        os.makedirs(FILES_OUT, exist_ok=True)
        exports = os.path.join(work_dir, "exports", "reports")
        shutil.copyfile(os.path.join(exports, report["pdf_path"]), os.path.join(FILES_OUT, "report.pdf"))
        shutil.copyfile(os.path.join(exports, report["pptx_path"]), os.path.join(FILES_OUT, "report.pptx"))

        seed = {
            "users": ok(c.get("/api/admin/users", headers=h)),
            "dataset": dataset,
            "summary": ok(c.get(f"/api/analytics/{ds}/summary", headers=h)),
            "forecasts": forecasts,
            "monthly": monthly,
            "queries": queries,
            "report": report,
            "auditLogs": ok(c.get("/api/admin/audit-logs", headers=h)),
            "notifications": ok(c.get("/api/admin/notifications", headers=h)),
        }

    with open(SEED_OUT, "w") as f:
        json.dump(seed, f, separators=(",", ":"))
    print(f"Wrote {SEED_OUT} ({os.path.getsize(SEED_OUT) // 1024} KB) and the sample report files")
    shutil.rmtree(work_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
