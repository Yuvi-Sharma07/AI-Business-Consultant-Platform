from typing import AsyncGenerator, List
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session
from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.core.security import decode_token
from backend.app.models.models import User
from backend.app.repositories.repositories import user_repo

# Setup OAuth2 token scheme (points to auth/login endpoint)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")

async def get_db() -> AsyncGenerator[Session, None]:
    # Declared async so FastAPI closes the session on the event loop. A sync generator
    # would close it on a worker thread, and under load every worker thread can be
    # busy waiting for a pooled connection that this very session is holding.
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def release_connection(db: Session) -> None:
    """End the session's read transaction so its pooled connection goes back to the pool.

    Call it before work that opens its own connection (pandas reads, raw SQL, eager
    Celery tasks), and between dependency steps. A request that holds a connection
    while it waits for something else (a second connection, or a worker thread for
    its next step) can deadlock the API under load: every pooled connection ends up
    held by a request that cannot move on.
    """
    db.commit()

def get_current_user(db: Session = Depends(get_db), token: str = Depends(oauth2_scheme)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token)
        user_id = payload.get("sub")
        token_type = payload.get("type")
        if user_id is None or token_type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = user_repo.get(db, id=int(user_id))
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    # Don't hold a connection while FastAPI moves on to the endpoint's thread
    release_connection(db)
    return user

class RoleChecker:
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        # Admin bypasses all checks
        if current_user.role == "Admin":
            return current_user
        if current_user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation restricted to roles: {', '.join(self.allowed_roles)} (Your role: {current_user.role})"
            )
        return current_user

