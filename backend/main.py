from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.api import auth, datasets, analytics, reports, admin
from backend.app.models.models import User
from backend.app.core.security import get_password_hash

app = FastAPI(
    title="AI Business Consultant Platform",
    description="Enterprise Business Intelligence & Generative AI Analysis API Suite",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Policy
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow React Dev Server or Docker configurations
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    # Lets the browser read the download filename when the API is on another origin
    expose_headers=["Content-Disposition"],
)

# Register API Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(datasets.router, prefix="/api/datasets", tags=["Datasets"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["GenAI & Analytics"])
app.include_router(reports.router, prefix="/api/reports", tags=["Executive Reports"])
app.include_router(admin.router, prefix="/api/admin", tags=["Administration"])

@app.on_event("startup")
def startup_db_initialization():
    # 1. Automatically generate relational tables
    Base.metadata.create_all(bind=engine)
    
    # 2. Seed Initial Admin Account
    db = SessionLocal()
    try:
        admin_user = db.query(User).filter(User.email == settings.INITIAL_ADMIN_EMAIL).first()
        if not admin_user:
            hashed_pwd = get_password_hash(settings.INITIAL_ADMIN_PASSWORD)
            new_admin = User(
                email=settings.INITIAL_ADMIN_EMAIL,
                hashed_password=hashed_pwd,
                name=settings.INITIAL_ADMIN_NAME,
                role="Admin",
                is_active=True,
                is_verified=True
            )
            db.add(new_admin)
            db.commit()
            print(f"[*] Initial Admin account seeded successfully: {settings.INITIAL_ADMIN_EMAIL}")
    except Exception as e:
        print(f"[!] Error seeding initial admin user: {str(e)}")
    finally:
        db.close()

@app.get("/")
def health_check():
    return {
        "status": "healthy",
        "service": "AI Business Consultant Platform Backend",
        "dialect": "SQLite" if settings.DATABASE_URL.startswith("sqlite") else "PostgreSQL"
    }
