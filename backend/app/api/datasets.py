import os
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user, RoleChecker
from backend.app.schemas.schemas import DatasetOut
from backend.app.models.models import User, Dataset, Notification
from backend.app.repositories.repositories import dataset_repo, audit_log_repo, notification_repo
from backend.app.services.cleaning_service import cleaning_service
from backend.app.core.database import engine

router = APIRouter()

# Restrict upload to Admin, Analyst, and Manager roles
@router.post("/upload", response_model=DatasetOut, status_code=status.HTTP_201_CREATED)
async def upload_csv(
    name: str = Form(...),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleChecker(["Admin", "Business Analyst", "Manager"]))
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only CSV files are supported."
        )
        
    # Setup upload directory
    upload_dir = os.path.join(os.getcwd(), "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    # Save file
    file_path = os.path.join(upload_dir, f"{int(os.path.getmtime(upload_dir) or 1)}_{file.filename}")
    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())
        
    try:
        # Run auto cleaning
        cleaned_df, cleaning_report = cleaning_service.analyze_and_clean(file_path)
        
        # Save to database dynamic table
        dynamic_table_name = f"dataset_data_{int(os.path.getmtime(upload_dir) or 1)}_{name.lower().replace(' ', '_')}"
        cleaned_df.to_sql(name=dynamic_table_name, con=engine, if_exists="replace", index=False)
        
        # Save dataset metadata
        dataset = Dataset(
            user_id=current_user.id,
            name=name,
            filename=file.filename,
            storage_path=file_path,
            dynamic_table_name=dynamic_table_name,
            schema_definition=cleaning_report["schema"],
            cleaning_report=cleaning_report
        )
        saved_dataset = dataset_repo.create(db, obj_in=dataset)
        
        # Audit Log
        audit_log_repo.log(
            db, 
            user_id=current_user.id, 
            action=f"UPLOAD_DATASET: {name}", 
            target_table="datasets"
        )
        
        # Create User Notification
        notif = Notification(
            user_id=current_user.id,
            title="Dataset Upload Success",
            message=f"Dataset '{name}' uploaded and cleaned. {cleaning_report.get('duplicate_rows', 0)} duplicates removed, {len(cleaning_report.get('cleaning_actions', []))} cleaning steps applied."
        )
        notification_repo.create(db, obj_in=notif)
        
        return saved_dataset
        
    except Exception as e:
        # Clean up file in case of error
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred during dataset processing: {str(e)}"
        )

@router.get("", response_model=list[DatasetOut])
def get_datasets(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """View all registered datasets in the platform."""
    return dataset_repo.get_multi(db, skip=skip, limit=limit)

@router.get("/{dataset_id}", response_model=DatasetOut)
def get_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Fetch detail meta for a specific dataset ID."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset

@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleChecker(["Admin", "Business Analyst"]))
):
    """Delete a dataset and its dynamic SQL table."""
    dataset = dataset_repo.get(db, id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
        
    # Drop table from SQL
    try:
        with engine.connect() as conn:
            # Check-and-drop table
            conn.execute(text(f'DROP TABLE IF EXISTS "{dataset.dynamic_table_name}"'))
    except Exception as e:
        print(f"Error dropping table {dataset.dynamic_table_name}: {str(e)}")
        
    # Remove from storage
    if os.path.exists(dataset.storage_path):
        os.remove(dataset.storage_path)
        
    dataset_repo.remove(db, id=dataset_id)
    audit_log_repo.log(db, user_id=current_user.id, action=f"DELETE_DATASET: {dataset.name}", target_table="datasets")
    return
