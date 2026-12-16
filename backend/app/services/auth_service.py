from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from jose import JWTError
from datetime import timedelta
from backend.app.schemas.schemas import UserCreate, Token, UserOut
from backend.app.models.models import User
from backend.app.repositories.repositories import user_repo
from backend.app.core.security import get_password_hash, verify_password, create_access_token, create_refresh_token, decode_token

class AuthService:
    @staticmethod
    def register_user(db: Session, user_in: UserCreate) -> User:
        db_user = user_repo.get_by_email(db, email=user_in.email)
        if db_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A user with this email already exists."
            )
        
        # Hash the password
        hashed_password = get_password_hash(user_in.password)
        
        user_obj = User(
            email=user_in.email,
            hashed_password=hashed_password,
            name=user_in.name,
            # Public sign-up always creates a Viewer. A role sent by the client is
            # ignored, or anyone could register as Admin; admins change roles later.
            role="Viewer",
            is_active=True,
            is_verified=False  # Standard flow would set this based on email verification
        )
        return user_repo.create(db, obj_in=user_obj)

    @staticmethod
    def authenticate_user(db: Session, email: str, password: str) -> User:
        user = user_repo.get_by_email(db, email=email)
        if not user or not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Inactive user account."
            )
        return user

    @staticmethod
    def login_user(db: Session, email: str, password: str) -> Token:
        user = AuthService.authenticate_user(db, email, password)
        access_token = create_access_token(subject=user.id, role=user.role)
        refresh_token = create_refresh_token(subject=user.id)
        
        return Token(
            access_token=access_token,
            refresh_token=refresh_token,
            role=user.role
        )

    @staticmethod
    def refresh_access_token(db: Session, refresh_token: str) -> Token:
        try:
            payload = decode_token(refresh_token)
            user_id = int(payload.get("sub"))
            token_type = payload.get("type")
            if token_type != "refresh":
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid token type."
                )
        except (JWTError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Could not validate credentials."
            )
        
        user = user_repo.get(db, id=user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found."
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Inactive user."
            )
        
        access_token = create_access_token(subject=user.id, role=user.role)
        new_refresh_token = create_refresh_token(subject=user.id)
        return Token(
            access_token=access_token,
            refresh_token=new_refresh_token,
            role=user.role
        )

auth_service = AuthService()
