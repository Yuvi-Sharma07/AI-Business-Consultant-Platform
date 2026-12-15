# AI Business Consultant Platform – Enterprise BI & GenAI Suite

An enterprise-grade SaaS business intelligence (BI) and generative AI analytics application. The platform replicates the experience of having a McKinsey/Bain/BCG consultant paired with interactive Tableau dashboard interfaces and an AI assistant.

---

## Technical Stack & Architecture

- **Clean Architecture**: Repository Pattern, Service Layer, and Dependency Injection.
- **Frontend**: React, TypeScript, Tailwind CSS, TanStack Query, React Router, Recharts.
- **Backend**: FastAPI, Python, SQLAlchemy, Alembic, JWT, Role-Based Access Control (RBAC).
- **Deployment**: Docker, Docker Compose, Nginx.
- **Analytics & AI**: NumPy, Pandas, Scikit-learn (Ridge time-series forecasts), OpenAI API / Gemini API (Heuristics fallback if keys are missing).

---

## Directory Structure

```text
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI Route controllers and Dependencies (RBAC check)
│   │   ├── core/         # DB session, Config, Security utils
│   │   ├── models/       # SQLAlchemy models (User, Dataset, Report, Chart, etc.)
│   │   ├── repositories/ # Generic Base repository operations
│   │   ├── schemas/      # Pydantic validation DTOs
│   │   └── services/     # Cleaning, AI text-to-SQL, ML Forecasts, PPTX briefs
│   ├── tests/            # Pytest test scripts
│   ├── Dockerfile
│   ├── requirements.txt
│   └── main.py           # FastAPI entrypoint & admin account seeding hook
├── frontend/
│   ├── src/
│   │   ├── components/   # Reusable UI widgets
│   │   ├── pages/        # Dashboard, AI Chat, Upload panel, Admin console
│   │   ├── services/     # Axios client connectors
│   │   ├── App.tsx       # Auth routers & session initializer
│   │   └── index.css     # Design tokens & glassmorphism utilities
│   ├── Dockerfile
│   ├── package.json
│   └── nginx.conf        # Production SPA server settings
├── docker-compose.yml    # Full local orchestration configurations
├── sales_data_sample.csv # Testing dataset containing duplicates & nulls
└── .env                  # Environment secrets configs
```

---

## Configuration (`.env`)

A default `.env` file has been generated in the root. 

Key environment variables:
- `DATABASE_URL`: SQLite local string `sqlite:///./app.db` or PostgreSQL in Docker.
- `INITIAL_ADMIN_EMAIL`: `admin@aiconsultant.com`
- `INITIAL_ADMIN_PASSWORD`: `AdminPass123!`
- `GEMINI_API_KEY` / `OPENAI_API_KEY`: API keys for GenAI Text-to-SQL parsing. (Fallbacks to heuristics if empty).
- `CELERY_TASK_ALWAYS_EAGER`: `true` (default) runs background jobs such as report generation inline, so no Redis or worker is needed locally. Set to `false` to send them to a Celery worker via `CELERY_BROKER_URL` (Docker does this).

---

## Local Development Setup

### 1. Backend Server Setup
From the root folder, execute:
```powershell
# Create virtual environment
python -m venv venv
venv\Scripts\activate

# Install libraries
pip install -r backend/requirements.txt

# Start local server
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
Swagger UI will be hosted at `http://127.0.0.1:8000/docs`.

Optional: to run report generation on a real background worker instead of inline, start Redis, set `CELERY_TASK_ALWAYS_EAGER=false`, and from the root folder run:
```powershell
celery -A backend.app.tasks.worker:celery_app worker --loglevel=info
```

### 2. Frontend React Client Setup
From the root folder, open a new shell and execute:
```powershell
cd frontend
npm install
npm run dev
```
The React development server will start at `http://localhost:5173`.

---

## Running inside Docker

Run the entire suite (PostgreSQL, Redis, Celery, Backend, Frontend Nginx):
```bash
docker-compose up --build
```
The application will be hosted at `http://localhost`.

---

## Running Unit Tests

Execute Pytest in the backend folder:
```powershell
pytest backend/tests/
```

---

## Access & Evaluation Walkthrough

1. Go to the frontend client at `http://localhost:5173`.
2. Sign in using the default Administrator credentials:
   - **Email**: `admin@aiconsultant.com`
   - **Password**: `AdminPass123!`
3. Navigate to **Upload Dataset** -> Choose `sales_data_sample.csv` (located in the root) -> click **Upload & Analyze**.
4. Review the automated data cleaning diagnostics (showing the duplicates and nulls capped/imputed).
5. Switch to **Summary Dashboard** to view KPIs, product distribution pie charts, and monthly trends.
6. Enter **AI Consulting Chatroom** and ask natural language queries:
   - *"Top products by revenue"*
   - *"Which region generated maximum revenue?"*
   - *"Monthly trends for Widget Alpha"*
7. Review the **What-If Scenario Simulator** adjusting price and marketing sliders to inspect projected volume elasticity changes.
8. Compile briefings and download PDF reports or PowerPoint slide packs.
