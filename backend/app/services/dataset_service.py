from sqlalchemy.orm import Session
from backend.app.core.database import engine
from backend.app.models.models import Dataset, Notification
from backend.app.repositories.repositories import dataset_repo, audit_log_repo, notification_repo
from backend.app.services.cleaning_service import cleaning_service


COPY_CHUNK_ROWS = 100_000


def write_table(df, table_name: str) -> None:
    """Stores a cleaned DataFrame as its own SQL table.

    On PostgreSQL the rows are streamed with COPY in chunks, several times faster
    than row-by-row INSERTs and without building one huge CSV in memory. pandas
    still creates the table, so column types are the same either way.
    """
    if engine.dialect.name != "postgresql":
        df.to_sql(name=table_name, con=engine, if_exists="replace", index=False)
        return

    df.head(0).to_sql(name=table_name, con=engine, if_exists="replace", index=False)
    columns = ", ".join('"' + str(c).replace('"', '""') + '"' for c in df.columns)
    raw = engine.raw_connection()
    try:
        with raw.driver_connection.cursor() as cur:
            with cur.copy(f'COPY "{table_name}" ({columns}) FROM STDIN WITH (FORMAT csv)') as copy:
                for start in range(0, len(df), COPY_CHUNK_ROWS):
                    copy.write(df.iloc[start:start + COPY_CHUNK_ROWS].to_csv(index=False, header=False))
        raw.commit()
    finally:
        raw.close()


def ingest_csv(db: Session, *, user_id: int, name: str, filename: str, file_path: str, table_name: str) -> Dataset:
    """Cleans a CSV, stores it as its own SQL table and records the dataset."""
    cleaned_df, cleaning_report = cleaning_service.analyze_and_clean(file_path)
    write_table(cleaned_df, table_name)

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
