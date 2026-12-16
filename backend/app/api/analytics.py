from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user, release_connection
from backend.app.schemas.schemas import QueryRequest, QueryResponse, ForecastRequest, ForecastResponse, SimulationRequest, SimulationResponse
from backend.app.models.models import User
from backend.app.repositories.repositories import dataset_repo, audit_log_repo
from backend.app.services.analysis_service import analysis_service
from backend.app.services.text_to_sql_service import text_to_sql_service
from backend.app.services.forecasting_service import forecasting_service
from backend.app.services.simulation_service import simulation_service

router = APIRouter()

@router.get("/{dataset_id}/summary")
def get_summary(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Retrieves standard aggregated corporate KPIs, top products, and periodic trends."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    table_name, schema = dataset.dynamic_table_name, dataset.schema_definition
    release_connection(db)  # the analysis below opens its own connection
        
    try:
        return analysis_service.get_summary_analytics(
            table_name, 
            schema
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Error compiling summary analytics: {str(e)}"
        )

@router.post("/{dataset_id}/query", response_model=QueryResponse)
def execute_natural_language_query(
    dataset_id: int,
    payload: QueryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Executes AI Text-to-SQL translation, runs query safely, and generates executive summaries."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    table_name, schema = dataset.dynamic_table_name, dataset.schema_definition
    release_connection(db)  # the analysis below opens its own connection
        
    try:
        response_data = text_to_sql_service.generate_sql_and_explain(
            table_name,
            schema,
            payload.question
        )
        
        # Log Audit Log
        audit_log_repo.log(
            db, 
            user_id=current_user.id, 
            action=f"TEXT_TO_SQL_QUERY on dataset {dataset_id}: '{payload.question[:40]}...'",
            target_table="datasets"
        )
        
        return response_data
    except Exception as e:
         raise HTTPException(
            status_code=500, 
            detail=f"Failed to process natural language query: {str(e)}"
        )

@router.post("/{dataset_id}/forecast", response_model=ForecastResponse)
def execute_forecast(
    dataset_id: int,
    payload: ForecastRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Generates future sales projections with confidence bounds based on a linear trend/seasonality model."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    table_name, schema = dataset.dynamic_table_name, dataset.schema_definition
    release_connection(db)  # the analysis below opens its own connection
        
    try:
        return forecasting_service.generate_forecast(
            table_name,
            payload.target_column,
            payload.date_column,
            payload.periods
        )
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Forecasting computation failed: {str(e)}"
        )

@router.post("/{dataset_id}/simulate", response_model=SimulationResponse)
def execute_simulation(
    dataset_id: int,
    payload: SimulationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Performs what-if scenarios based on adjusting price, discounts, or marketing parameters."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    table_name, schema = dataset.dynamic_table_name, dataset.schema_definition
    release_connection(db)  # the analysis below opens its own connection
        
    try:
        return simulation_service.run_scenario(
            table_name,
            payload.target_column,
            payload.date_column,
            payload.modifiers
        )
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Scenario simulation execution failed: {str(e)}"
        )
