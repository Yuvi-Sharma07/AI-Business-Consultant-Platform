import os
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user
from backend.app.schemas.schemas import ReportOut
from backend.app.models.models import User, Report
from backend.app.repositories.repositories import dataset_repo, report_repo, audit_log_repo
from backend.app.services.analysis_service import analysis_service
from backend.app.services.report_generator import ReportGenerator

router = APIRouter()

@router.post("/{dataset_id}/generate", response_model=ReportOut)
def generate_briefing_reports(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Compiles dashboard analytical summaries and generates PDF and PPTX slides."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    try:
        # 1. Fetch analysis details
        analysis = analysis_service.get_summary_analytics(
            dataset.dynamic_table_name, 
            dataset.schema_definition
        )
        
        kpis = analysis["kpis"]
        top_products = analysis["top_products"]
        
        # Consultant standard items
        insights = [
            f"Total computed sales stands at ${kpis['total_revenue']:,.2f} with profit margins averaging {kpis['profit_margin']:.1f}%.",
            f"Top performing product segment '{top_products[0]['name'] if top_products else 'N/A'}' is the leading driver of top-line revenue.",
            f"Recent trends indicate monthly growth rate indexing at {kpis['growth_rate']:+.1f}%."
        ]
        
        recommendations = [
            "Initiate dynamic inventory staging based on high volume product clusters.",
            "Reallocate marketing allocations from trailing categories to prime drivers.",
            "Develop regional pricing models to offset logistics/operational margins."
        ]
        
        # 2. Invoke PDF and PPTX compilation
        pdf_path = ReportGenerator.generate_pdf(
            dataset.name, kpis, top_products, recommendations, insights
        )
        
        pptx_path = ReportGenerator.generate_pptx(
            dataset.name, kpis, top_products, recommendations
        )
        
        # 3. Create Report record
        report = Report(
            dataset_id=dataset_id,
            user_id=current_user.id,
            title=f"Executive Briefing: {dataset.name}",
            summary=f"Automated business brief compiled for {dataset.name}.",
            insights=insights,
            recommendations=recommendations,
            pdf_path=os.path.basename(pdf_path),
            pptx_path=os.path.basename(pptx_path)
        )
        
        saved_report = report_repo.create(db, obj_in=report)
        audit_log_repo.log(db, user_id=current_user.id, action=f"GENERATE_REPORT: {report.title}", target_table="reports")
        
        return saved_report
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to generate briefing reports: {str(e)}"
        )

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
