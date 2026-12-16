import os
import tempfile

# Must run before the app is imported: settings are read at import time.
_tmp_dir = tempfile.mkdtemp(prefix="ai_consultant_tests_")
# SQLite by default; CI also runs the suite on PostgreSQL via TEST_DATABASE_URL
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{os.path.join(_tmp_dir, 'test.db')}"
os.environ["ENVIRONMENT"] = "test"
# Run Celery tasks inline so tests need no Redis broker or worker.
os.environ["CELERY_TASK_ALWAYS_EAGER"] = "true"
