# AI Business Consultant Platform

Upload a sales CSV and get an automated business review: cleaned data, an executive KPI dashboard, plain-English questions answered with SQL, 12-month forecasts, what-if pricing scenarios, and downloadable PDF / PowerPoint briefings.

**[Open the live demo](https://yuvi-sharma07.github.io/AI-Business-Consultant-Platform/)** · [Features](#features) · [Quick start](#quick-start-docker) · [Benchmarks](#benchmarks) · [Local development](#local-development)

[![CI](https://github.com/Yuvi-Sharma07/AI-Business-Consultant-Platform/actions/workflows/ci.yml/badge.svg)](https://github.com/Yuvi-Sharma07/AI-Business-Consultant-Platform/actions/workflows/ci.yml) [![Live demo](https://github.com/Yuvi-Sharma07/AI-Business-Consultant-Platform/actions/workflows/pages.yml/badge.svg)](https://yuvi-sharma07.github.io/AI-Business-Consultant-Platform/)

![Demo walkthrough](docs/demo.gif)

> The [live demo](https://yuvi-sharma07.github.io/AI-Business-Consultant-Platform/) runs the real React frontend against an in-browser mock of the API, so it needs no server and nothing leaves your browser. Its data was recorded from the real backend running on the demo dataset. Press **Sign in** (the admin login is pre-filled), then try the overview, Ask the data, Forecast and Scenarios pages. **Reset demo** in the corner restores the original data. Uploading your own CSV needs the full app: run it with Docker (below).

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

Docker runs the app in production mode, so it needs real secrets first. Copy the example settings:

```bash
cp .env.example .env
```

In `.env`, set `POSTGRES_PASSWORD`, `INITIAL_ADMIN_PASSWORD` (12+ characters) and `JWT_SECRET`. Generate the secret with:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Then start everything:

```bash
docker compose up --build
```

Open <http://localhost> and sign in as `admin@aiconsultant.com` with the admin password you set. This starts PostgreSQL, Redis, the FastAPI backend, the Celery worker and the React app behind Nginx. The app refuses to start while any of the three secrets is missing or still a default.

## Try it with the sample data

1. Go to **Data** and upload [`demo/retail_sales_2024_2025.csv`](demo/retail_sales_2024_2025.csv): two years of retail sales across 5 products and 5 regions, with some duplicates and missing values included on purpose.
2. Review the cleaning report, then open **Overview**.
3. In **Ask the data**, try:
   - *Top products by revenue*
   - *Which region generated maximum revenue?*
   - *Monthly trends for Widget Alpha*
4. In **Forecast**, choose `sales` and `order_date` and run a 12-month forecast.
5. In **Scenarios**, move the price and marketing sliders and run the scenario.
6. Back on **Overview**, click **Generate brief** and download the PDF or the slide deck.

A smaller file, [`sales_data_sample.csv`](sales_data_sample.csv), is also included for quick tests.

## Live demo

The demo is published to GitHub Pages by [`.github/workflows/pages.yml`](.github/workflows/pages.yml) on every push to `main` that changes the frontend. It builds the frontend with `VITE_DEMO=true`, which swaps the API client for the in-browser mock in [`frontend/src/demo/`](frontend/src/demo).

Build it yourself:

```bash
cd frontend
VITE_DEMO=true npm run build
```

The mock's data comes from the real backend. After changing the backend or the demo dataset, record it again from the repository root:

```bash
python backend/scripts/export_demo_seed.py
```

### Deploy the full app

To run the real backend online, [`render.yaml`](render.yaml) deploys the single-container [`Dockerfile`](Dockerfile) to Render's free plan: the API serves the React app and loads the demo dataset on start.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Yuvi-Sharma07/AI-Business-Consultant-Platform)

On the free plan the app sleeps after 15 minutes without visitors (the next visit takes about a minute), and data resets on each restart. The same image runs on any Docker host:

```bash
docker build -t ai-consultant-demo .
docker run -p 8000:8000 ai-consultant-demo
```

---

## Benchmarks

Measured on 4 vCPU with PostgreSQL 16, Redis and Celery. Full method and results: [`benchmarks/`](benchmarks/README.md).

| What | Result |
|---|---|
| API at 50 concurrent connections | 0 errors; forecast 817 req/s (p50 54 ms), dashboard summary 410 req/s |
| Connection-pool deadlock found under load | Analytics requests failing: **100% → 0%** |
| Uploading 1M rows to PostgreSQL | Table write **20.0 s → 2.4 s** with streamed `COPY` (271K rows/s end to end) |
| Text-to-SQL guard, 31 injection attacks | Blocked **48% → 100%**, all 15 legitimate queries still allowed |
| Login page JavaScript | **200 KB → 92 KB** gzip |
| Forecast backtest | 27.1% MAPE; does not beat a seasonal baseline (23.0%) on 2 years of sample data |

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

Run from the repository root. The tests use a temporary SQLite database; to run them on PostgreSQL, set `TEST_DATABASE_URL` (for example `postgresql://postgres:postgres@localhost:5432/test`).

[CI](.github/workflows/ci.yml) runs on every push and pull request: the tests on both SQLite and PostgreSQL, the [text-to-SQL guard suite](benchmarks/README.md#text-to-sql-guard), and the frontend lint and build.

---

## Configuration

Settings are read from environment variables or a `.env` file in the repository root. See [`.env.example`](.env.example).

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./app.db` | SQLAlchemy URL. Docker uses PostgreSQL. |
| `ENVIRONMENT` | `development` | `production` (set by Docker Compose) refuses default or weak secrets. |
| `JWT_SECRET` | dev value | Required in production: a random string of 32+ characters. |
| `POSTGRES_PASSWORD` | none | Docker Compose only: password for the PostgreSQL container. |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | `admin@aiconsultant.com` / `AdminPass123!` | Admin account created on first start. Production requires a new password of 12+ characters. |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | empty | Optional LLMs for Text-to-SQL; falls back to a rule-based parser. |
| `CELERY_TASK_ALWAYS_EAGER` | `true` | `true` runs background jobs inline; Docker sets `false` to use the worker. |
| `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | `redis://localhost:6379/0` | Redis used by Celery. |
| `VITE_API_URL` (frontend build) | `/api` | Set only if the API is served from a different host. |
| `VITE_DEMO` (frontend build) | empty | `true` builds the static live demo with the in-browser mock API. |
| `FRONTEND_DIST` | empty | Folder of the built React app; when set, the API server also serves the frontend (used by the demo `Dockerfile`). |
| `DEMO_DATASET_PATH` | empty | CSV loaded on startup when the database has no datasets (used by the demo `Dockerfile`). |

> Secrets live only in `.env`, which git ignores. The PostgreSQL and Redis ports are published to this machine only (`127.0.0.1`).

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
│   ├── scripts/           # records the live demo's data from the real API
│   ├── tests/
│   └── main.py            # app entry point
├── frontend/
│   └── src/
│       ├── components/    # sidebar
│       ├── demo/          # in-browser mock API for the live demo
│       ├── pages/         # dashboard, upload, chat, forecast, simulator, admin
│       └── services/      # API client
├── .github/workflows/      # GitHub Pages deploy of the live demo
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

---

## Contributors

<a href="https://github.com/Yuvi-Sharma07"><img src="https://github.com/Yuvi-Sharma07.png?size=120" width="80" height="80" alt="Yuvraj Sharma" style="border-radius: 50%"></a>

**Yuvraj Sharma** ([@Yuvi-Sharma07](https://github.com/Yuvi-Sharma07)): creator and maintainer
