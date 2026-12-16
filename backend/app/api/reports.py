import os
from celery.result import AsyncResult
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user, release_connection
from backend.app.schemas.schemas import ReportOut, ReportTaskOut
from backend.app.models.models import User
from backend.app.repositories.repositories import dataset_repo, report_repo
from backend.app.tasks.worker import celery_app, generate_report

router = APIRouter()

@router.post(
    "/{dataset_id}/generate",
    response_model=ReportTaskOut,
    status_code=status.HTTP_202_ACCEPTED
)
def generate_briefing_reports(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Queues PDF and PPTX briefing generation on the Celery worker.
    Poll GET /reports/tasks/{task_id} until status is SUCCESS or FAILURE."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    user_id = current_user.id
    release_connection(db)  # in eager mode the task runs here with its own session

    try:
        result = generate_report.delay(dataset_id, user_id)
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Report queue unavailable: {str(e)}"
        )
    return _task_out(result)

@router.get("/tasks/{task_id}", response_model=ReportTaskOut)
def get_report_task_status(
    task_id: str,
    current_user: User = Depends(get_current_user)
):
    """Returns the progress of a queued report generation task."""
    return _task_out(AsyncResult(task_id, app=celery_app))

def _task_out(result) -> ReportTaskOut:
    out = ReportTaskOut(task_id=result.id, status=result.status)
    if result.successful():
        out.report_id = result.result["report_id"]
    elif result.failed():
        out.error = f"Failed to generate briefing reports: {result.result}"
    return out

@router.get("", response_model=list[ReportOut])
def get_reports(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """View all available generated reports."""
    return report_repo.get_multi(db, skip=skip, limit=limit)

@router.get("/download/{file_type}/{report_id}")
def download_report_file(
    file_type: str,
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Streams the requested PDF or PPTX slide brief file back to the browser."""
    file_type = file_type.lower()
    if file_type not in ("pdf", "pptx"):
        raise HTTPException(status_code=400, detail="file_type must be 'pdf' or 'pptx'")

    report = report_repo.get(db, id=report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    filename = report.pdf_path if file_type == "pdf" else report.pptx_path
    if not filename:
         raise HTTPException(status_code=400, detail="Requested file format path is empty")
         
    file_path = os.path.join(os.getcwd(), "exports", "reports", filename)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found on disk")
        
    media_type = "application/pdf" if file_type == "pdf" else "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=filename
    )
