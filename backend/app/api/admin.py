from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user, RoleChecker
from backend.app.schemas.schemas import AuditLogOut, UserOut, UserUpdate, NotificationOut
from backend.app.models.models import User, AuditLog, Notification
from backend.app.repositories.repositories import audit_log_repo, user_repo, notification_repo

router = APIRouter()

# 1. Audit Logs (Restricted to Admin)
@router.get("/audit-logs", response_model=list[AuditLogOut])
def get_audit_logs(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleChecker(["Admin"]))
):
    """Retrieve all operational audit logs. Restricted to Admin."""
    return audit_log_repo.get_multi(db, skip=skip, limit=limit)

# 2. Users Management (Restricted to Admin)
@router.get("/users", response_model=list[UserOut])
def list_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleChecker(["Admin"]))
):
    """List all user profiles. Restricted to Admin."""
    return user_repo.get_multi(db, skip=skip, limit=limit)

@router.put("/users/{user_id}", response_model=UserOut)
def update_user_profile(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(RoleChecker(["Admin"]))
):
    """Update role, status, or name of a user. Restricted to Admin."""
    db_user = user_repo.get(db, id=user_id)
    if not db_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    update_data = payload.dict(exclude_unset=True)
    updated_user = user_repo.update(db, db_obj=db_user, obj_in=update_data)
    
    audit_log_repo.log(
        db, 
        user_id=current_user.id, 
        action=f"UPDATE_USER_ROLE user_id={user_id} update={str(update_data)}", 
        target_table="users"
    )
    return updated_user

# 3. Notification Endpoints (Open to all authenticated users for their own records)
@router.get("/notifications", response_model=list[NotificationOut])
def list_my_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List unread system notifications for the logged-in user."""
    return notification_repo.get_unread_by_user(db, user_id=current_user.id)

@router.put("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Mark a notification as read."""
    notif = notification_repo.get(db, id=notification_id)
    if not notif or notif.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
        
    updated = notification_repo.update(db, db_obj=notif, obj_in={"status": "read"})
    return updated
