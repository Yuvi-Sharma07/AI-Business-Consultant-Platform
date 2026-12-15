# AI Business Consultant Platform

Upload a sales CSV and get an automated business review: cleaned data, an executive KPI dashboard, plain-English questions answered with SQL, 12-month forecasts, what-if pricing scenarios, and downloadable PDF / PowerPoint briefings.

![Demo walkthrough](docs/demo.gif)

**Stack:** React 19 · TypeScript · Tailwind CSS · Recharts &nbsp;|&nbsp; FastAPI · SQLAlchemy · Pandas · scikit-learn · Celery &nbsp;|&nbsp; PostgreSQL / SQLite · Redis · Docker · Nginx

---

## Features

| | |
|---|---|
| **Automated data cleaning** | Removes duplicates, imputes missing values, clips outliers, normalises column names and infers SQL types, with a full report of every change. |
| **Executive dashboard** | Revenue, profit, margin and growth KPIs, monthly trend, regional and product breakdowns. |
| **AI consulting chat** | Ask questions in plain English ("top products by revenue"). They are translated to read-only SQL (Gemini or OpenAI if a key is set, otherwise a built-in parser), run on your data and charted. |
| **Forecasting** | Ridge-regression trend + seasonality model with confidence bounds and error metrics (MAE, RMSE). |
| **Scenario simulator** | Adjust price, marketing spend and discount to see the projected revenue impact. |
| **PDF & PowerPoint briefings** | Generated in the background by a Celery worker and downloadable from the dashboard. |
| **Access control & auditing** | JWT authentication, four roles (Admin, Manager, Business Analyst, Viewer) and an audit trail of every action. |

## Screenshots

| Data cleaning report | Executive dashboard |
|---|---|
| ![Data cleaning](docs/screenshots/02-upload-cleaning.jpg) | ![Dashboard](docs/screenshots/03-dashboard.jpg) |
| **AI consulting chat** | **Forecasting** |
| ![AI chat](docs/screenshots/04-ai-chat.jpg) | ![Forecast](docs/screenshots/05-forecast.jpg) |
| **What-if scenarios** | **Admin & audit log** |
| ![Scenario simulator](docs/screenshots/06-scenario.jpg) | ![Audit log](docs/screenshots/07-admin-audit.jpg) |

---

## Quick start (Docker)

```bash
docker compose up --build
```

Open <http://localhost> and sign in with:

- **Email:** `admin@aiconsultant.com`
- **Password:** `AdminPass123!`

This starts PostgreSQL, Redis, the FastAPI backend, the Celery worker and the React app behind Nginx.

## Try the demo

1. Go to **Upload Dataset** and upload [`demo/retail_sales_2024_2025.csv`](demo/retail_sales_2024_2025.csv): two years of retail sales across 5 products and 5 regions, with some duplicates and missing values included on purpose.
2. Review the cleaning report, then open **Summary Dashboard**.
3. In **AI Consulting Chat**, try:
   - *Top products by revenue*
   - *Which region generated maximum revenue?*
   - *Monthly trends for Widget Alpha*
4. In **Predictive Forecast**, choose `sales` and `order_date` and run a 12-month forecast.
5. In **Scenario Simulator**, move the price and marketing sliders and run the simulation.
6. Back on the dashboard, click **Generate PDF / PPTX Pack** and download the briefing.

A smaller file, [`sales_data_sample.csv`](sales_data_sample.csv), is also included for quick tests.

---

## Local development

Requires Python 3.11+ and Node.js 20.19+.

**1. Backend** (from the repository root):

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r backend/requirements.txt
cp .env.example .env            # optional, defaults work out of the box
uvicorn backend.main:app --reload --port 8000
```

API docs: <http://localhost:8000/docs>

**2. Frontend** (in a second terminal):

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The dev server forwards `/api` requests to the backend on port 8000.

Locally, SQLite is used and background jobs run inline, so you do not need PostgreSQL or Redis.

**Optional: run report generation on a real worker.** Start Redis, set `CELERY_TASK_ALWAYS_EAGER=false` in `.env`, restart the backend, and run:

```bash
celery -A backend.app.tasks.worker:celery_app worker --loglevel=info
```

## Tests

```bash
pytest
```

Run from the repository root. The tests use a temporary database.

---

## Configuration

Settings are read from environment variables or a `.env` file in the repository root. See [`.env.example`](.env.example).

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./app.db` | SQLAlchemy URL. Docker uses PostgreSQL. |
| `JWT_SECRET` | dev value | **Change for any shared deployment.** |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | see above | Admin account created on first start. |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | empty | Optional LLMs for Text-to-SQL; falls back to a rule-based parser. |
| `CELERY_TASK_ALWAYS_EAGER` | `true` | `true` runs background jobs inline; Docker sets `false` to use the worker. |
| `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | `redis://localhost:6379/0` | Redis used by Celery. |
| `VITE_API_URL` (frontend build) | `/api` | Set only if the API is served from a different host. |

> The database password and JWT secret in `docker-compose.yml` are for local use only. Replace them before deploying anywhere public.

## Project structure

```text
├── backend/
│   ├── app/
│   │   ├── api/           # FastAPI routes + auth/role dependencies
│   │   ├── core/          # settings, database, security
│   │   ├── models/        # SQLAlchemy models
│   │   ├── repositories/  # data-access layer
│   │   ├── schemas/       # Pydantic request/response models
│   │   ├── services/      # cleaning, analytics, Text-to-SQL, forecasting, reports
│   │   └── tasks/         # Celery app and background tasks
│   ├── tests/
│   └── main.py            # app entry point
├── frontend/
│   └── src/
│       ├── components/    # sidebar
│       ├── pages/         # dashboard, upload, chat, forecast, simulator, admin
│       └── services/      # API client
├── demo/                  # demo dataset
├── docs/                  # screenshots and demo GIF
└── docker-compose.yml
```

## API overview

All endpoints are under `/api` and, except login and register, need a `Bearer` token. Full interactive docs are at `/docs`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| Datasets | `POST /datasets/upload`, `GET /datasets`, `GET /datasets/{id}`, `DELETE /datasets/{id}` |
| Analytics | `GET /analytics/{id}/summary`, `POST /analytics/{id}/query`, `POST /analytics/{id}/forecast`, `POST /analytics/{id}/simulate` |
| Reports | `POST /reports/{dataset_id}/generate` → task id, `GET /reports/tasks/{task_id}`, `GET /reports`, `GET /reports/download/{pdf\|pptx}/{id}` |
| Admin | `GET /admin/users`, `PUT /admin/users/{id}`, `GET /admin/audit-logs`, `GET /admin/notifications` |
