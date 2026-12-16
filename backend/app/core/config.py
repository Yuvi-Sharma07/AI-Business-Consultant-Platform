import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    JWT_SECRET: str = "supersecretkeychangeinproduction1234567890"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    DATABASE_URL: str = "sqlite:///./app.db"
    # Connection pool, and how many requests may run at once. Keep the request limit
    # at or below half of DB_POOL_SIZE + DB_MAX_OVERFLOW (see core/concurrency.py).
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 10
    MAX_CONCURRENT_REQUESTS: int = 10
    # Cache analytics results per dataset table (tables never change after upload)
    ANALYTICS_CACHE: bool = True
    
    REDIS_URL: str = "redis://localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://localhost:6379/0"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/0"
    # Run Celery tasks inline (no Redis/worker needed). Docker sets this to false.
    CELERY_TASK_ALWAYS_EAGER: bool = True
    
    OPENAI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    
    INITIAL_ADMIN_EMAIL: str = "admin@aiconsultant.com"
    INITIAL_ADMIN_PASSWORD: str = "AdminPass123!"
    INITIAL_ADMIN_NAME: str = "Enterprise Admin"

    # Live demo: serve the built React app from this server, and load a
    # sample dataset on startup when the database has none.
    FRONTEND_DIST: Optional[str] = None
    DEMO_DATASET_PATH: Optional[str] = None

    # Use env file if exists
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
