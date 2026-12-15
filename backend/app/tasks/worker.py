"""Celery application and background tasks.

Start a worker from the repository root (or /app in Docker) with:
    celery -A backend.app.tasks.worker:celery_app worker --loglevel=info

When CELERY_TASK_ALWAYS_EAGER is true (the default for local development and
tests), tasks run inline in the API process and no broker or worker is needed.
"""
from celery import Celery
from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.repositories.repositories import dataset_repo
from backend.app.services.report_service import build_briefing_report

celery_app = Celery(
    "ai_consultant",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_always_eager=settings.CELERY_TASK_ALWAYS_EAGER,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_track_started=True,
    result_expires=60 * 60 * 24,
    broker_connection_retry_on_startup=True,
)


@celery_app.task(name="reports.generate")
def generate_report(dataset_id: int, user_id: int) -> dict:
    """Builds the PDF/PPTX briefing for a dataset and returns the new report id."""
    db = SessionLocal()
    try:
        dataset = dataset_repo.get(db, id=dataset_id)
        if not dataset:
            raise ValueError(f"Dataset {dataset_id} not found")
        report = build_briefing_report(db, dataset, user_id)
        return {"report_id": report.id}
    finally:
        db.close()
