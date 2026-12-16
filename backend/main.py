import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from backend.app.core.config import settings
from backend.app.core.concurrency import ConcurrencyLimitMiddleware
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.api import auth, datasets, analytics, reports, admin
from backend.app.models.models import User, Dataset
from backend.app.core.security import get_password_hash
from backend.app.services.dataset_service import ingest_csv

app = FastAPI(
    title="AI Business Consultant Platform",
    description="Enterprise Business Intelligence & Generative AI Analysis API Suite",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# Bound in-flight requests so the thread pool and the DB pool can't deadlock under load
app.add_middleware(ConcurrencyLimitMiddleware, limit=settings.MAX_CONCURRENT_REQUESTS)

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

    # 3. Live demo: load the sample dataset when the database has none
    if settings.DEMO_DATASET_PATH:
        seed_demo_dataset(settings.DEMO_DATASET_PATH)

def seed_demo_dataset(csv_path: str):
    db = SessionLocal()
    try:
        if db.query(Dataset).first():
            return
        admin = db.query(User).filter(User.email == settings.INITIAL_ADMIN_EMAIL).first()
        if not admin:
            return
        ingest_csv(
            db,
            user_id=admin.id,
            name="Retail Sales 2024-25",
            filename=os.path.basename(csv_path),
            file_path=csv_path,
            table_name="dataset_data_demo_retail_sales"
        )
        print(f"[*] Demo dataset loaded from {csv_path}")
    except Exception as e:
        print(f"[!] Error loading demo dataset: {str(e)}")
    finally:
        db.close()

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "AI Business Consultant Platform Backend",
        "dialect": "SQLite" if settings.DATABASE_URL.startswith("sqlite") else "PostgreSQL"
    }

FRONTEND_DIST = os.path.realpath(settings.FRONTEND_DIST) if settings.FRONTEND_DIST else None

if FRONTEND_DIST and os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
    # Single-server mode (live demo): serve the built React app, falling back
    # to index.html so client-side routes like /login work on reload.
    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = os.path.realpath(os.path.join(FRONTEND_DIST, full_path))
        if candidate.startswith(FRONTEND_DIST + os.sep) and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
else:
    @app.get("/")
    def root():
        return health_check()
