from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from backend.app.api.deps import get_db, get_current_user
from backend.app.schemas.schemas import UserCreate, Token, UserOut, UserLogin
from backend.app.models.models import User
from backend.app.services.auth_service import auth_service
from backend.app.repositories.repositories import audit_log_repo

router = APIRouter()

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    user = auth_service.register_user(db, user_in)
    # Log audit event (use system user id or newly created user id)
    audit_log_repo.log(db, user_id=user.id, action="REGISTER_USER", target_table="users")
    return user

@router.post("/login", response_model=Token)
def login(login_in: UserLogin, db: Session = Depends(get_db)):
    tokens = auth_service.login_user(db, login_in.email, login_in.password)
    user = auth_service.authenticate_user(db, login_in.email, login_in.password)
    audit_log_repo.log(db, user_id=user.id, action="LOGIN_USER", target_table="users")
    return tokens

@router.post("/refresh", response_model=Token)
def refresh_token(refresh_token: str, db: Session = Depends(get_db)):
    tokens = auth_service.refresh_access_token(db, refresh_token)
    return tokens

@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
