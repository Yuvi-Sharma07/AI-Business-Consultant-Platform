from sqlalchemy.orm import Session
from backend.app.core.database import engine
from backend.app.models.models import Dataset, Notification
from backend.app.repositories.repositories import dataset_repo, audit_log_repo, notification_repo
from backend.app.services.cleaning_service import cleaning_service


def ingest_csv(db: Session, *, user_id: int, name: str, filename: str, file_path: str, table_name: str) -> Dataset:
    """Cleans a CSV, stores it as its own SQL table and records the dataset."""
    cleaned_df, cleaning_report = cleaning_service.analyze_and_clean(file_path)
    cleaned_df.to_sql(name=table_name, con=engine, if_exists="replace", index=False)

    dataset = Dataset(
        user_id=user_id,
        name=name,
        filename=filename,
        storage_path=file_path,
        dynamic_table_name=table_name,
        schema_definition=cleaning_report["schema"],
        cleaning_report=cleaning_report
    )
    saved_dataset = dataset_repo.create(db, obj_in=dataset)

    audit_log_repo.log(db, user_id=user_id, action=f"UPLOAD_DATASET: {name}", target_table="datasets")
    notification_repo.create(db, obj_in=Notification(
        user_id=user_id,
        title="Dataset Upload Success",
        message=f"Dataset '{name}' uploaded and cleaned. {cleaning_report.get('duplicate_rows', 0)} duplicates removed, {len(cleaning_report.get('cleaning_actions', []))} cleaning steps applied."
    ))
    return saved_dataset
