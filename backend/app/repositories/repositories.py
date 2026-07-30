from typing import Generic, Type, TypeVar, List, Optional, Any, Dict
from sqlalchemy.orm import Session
from backend.app.core.database import Base
from backend.app.models.models import User, Dataset, Report, AuditLog, Notification, Chart

ModelType = TypeVar("ModelType", bound=Base)

class BaseRepository(Generic[ModelType]):
    def __init__(self, model: Type[ModelType]):
        self.model = model

    def get(self, db: Session, id: Any) -> Optional[ModelType]:
        return db.query(self.model).filter(self.model.id == id).first()

    def get_multi(self, db: Session, *, skip: int = 0, limit: int = 100) -> List[ModelType]:
        return db.query(self.model).offset(skip).limit(limit).all()

    def create(self, db: Session, *, obj_in: Any) -> ModelType:
        db.add(obj_in)
        db.commit()
        db.refresh(obj_in)
        return obj_in

    def update(self, db: Session, *, db_obj: ModelType, obj_in: Dict[str, Any]) -> ModelType:
        for field in obj_in:
            if hasattr(db_obj, field):
                setattr(db_obj, field, obj_in[field])
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj

    def remove(self, db: Session, *, id: Any) -> ModelType:
        obj = db.query(self.model).get(id)
        db.delete(obj)
        db.commit()
        return obj

class UserRepository(BaseRepository[User]):
    def __init__(self):
        super().__init__(User)

    def get_by_email(self, db: Session, email: str) -> Optional[User]:
        return db.query(User).filter(User.email == email).first()

class DatasetRepository(BaseRepository[Dataset]):
    def __init__(self):
        super().__init__(Dataset)

    def get_by_user(self, db: Session, user_id: int, skip: int = 0, limit: int = 100) -> List[Dataset]:
        return db.query(Dataset).filter(Dataset.user_id == user_id).offset(skip).limit(limit).all()

class ReportRepository(BaseRepository[Report]):
    def __init__(self):
        super().__init__(Report)

    def get_by_user(self, db: Session, user_id: int, skip: int = 0, limit: int = 100) -> List[Report]:
        return db.query(Report).filter(Report.user_id == user_id).offset(skip).limit(limit).all()

class ChartRepository(BaseRepository[Chart]):
    def __init__(self):
        super().__init__(Chart)

    def get_by_dataset(self, db: Session, dataset_id: int) -> List[Chart]:
        return db.query(Chart).filter(Chart.dataset_id == dataset_id).all()

class AuditLogRepository(BaseRepository[AuditLog]):
    def __init__(self):
        super().__init__(AuditLog)

    def log(self, db: Session, user_id: int, action: str, target_table: Optional[str] = None, ip_address: Optional[str] = None) -> AuditLog:
        log_entry = AuditLog(
            user_id=user_id,
            action=action,
            target_table=target_table,
            ip_address=ip_address
        )
        return self.create(db, obj_in=log_entry)

class NotificationRepository(BaseRepository[Notification]):
    def __init__(self):
        super().__init__(Notification)

    def get_unread_by_user(self, db: Session, user_id: int) -> List[Notification]:
        return db.query(Notification).filter(Notification.user_id == user_id, Notification.status == "unread").all()

# Singletons for dependency injection
user_repo = UserRepository()
dataset_repo = DatasetRepository()
report_repo = ReportRepository()
chart_repo = ChartRepository()
audit_log_repo = AuditLogRepository()
notification_repo = NotificationRepository()
