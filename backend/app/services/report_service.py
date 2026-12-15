import os
from sqlalchemy.orm import Session
from backend.app.models.models import Dataset, Report
from backend.app.repositories.repositories import report_repo, audit_log_repo
from backend.app.services.analysis_service import analysis_service
from backend.app.services.report_generator import ReportGenerator


def build_briefing_report(db: Session, dataset: Dataset, user_id: int) -> Report:
    """Compiles dashboard analytics for a dataset, renders the PDF and PPTX
    briefs, and stores a Report record. Runs inside the Celery worker."""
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
        dataset_id=dataset.id,
        user_id=user_id,
        title=f"Executive Briefing: {dataset.name}",
        summary=f"Automated business brief compiled for {dataset.name}.",
        insights=insights,
        recommendations=recommendations,
        pdf_path=os.path.basename(pdf_path),
        pptx_path=os.path.basename(pptx_path)
    )

    saved_report = report_repo.create(db, obj_in=report)
    audit_log_repo.log(db, user_id=user_id, action=f"GENERATE_REPORT: {report.title}", target_table="reports")
    return saved_report
