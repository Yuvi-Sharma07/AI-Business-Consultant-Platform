import os
import re
import uuid
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user, RoleChecker, release_connection
from backend.app.schemas.schemas import DatasetOut
from backend.app.models.models import User
from backend.app.repositories.repositories import dataset_repo, audit_log_repo
from backend.app.services.dataset_service import ingest_csv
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
    file_path = os.path.join(upload_dir, f"{uuid.uuid4().hex[:8]}_{os.path.basename(file.filename)}")
    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())
        
    try:
        # A new table per upload, never reused: analytics results are cached per table.
        # Only [a-z0-9_] from the user's name, because the name ends up inside SQL.
        slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")[:40] or "dataset"
        dynamic_table_name = f"dataset_data_{slug}_{uuid.uuid4().hex[:8]}"
        user_id = current_user.id
        release_connection(db)  # writing the table with pandas opens its own connection
        return ingest_csv(
            db,
            user_id=user_id,
            name=name,
            filename=file.filename,
            file_path=file_path,
            table_name=dynamic_table_name
        )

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
    table_name, storage_path, dataset_name = dataset.dynamic_table_name, dataset.storage_path, dataset.name
    release_connection(db)  # dropping the table opens its own connection

    # Drop table from SQL
    try:
        with engine.begin() as conn:
            conn.execute(text(f'DROP TABLE IF EXISTS "{table_name}"'))
    except Exception as e:
        print(f"Error dropping table {table_name}: {str(e)}")

    # Remove from storage
    if os.path.exists(storage_path):
        os.remove(storage_path)
        
    dataset_repo.remove(db, id=dataset_id)
    audit_log_repo.log(db, user_id=current_user.id, action=f"DELETE_DATASET: {dataset_name}", target_table="datasets")
    return
