# Single-container build for the live demo: the FastAPI server also serves the
# React app, and the sample dataset is loaded on startup.
# For the full stack (PostgreSQL, Redis, Celery worker) use docker-compose.yml.

FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend/ backend/
COPY demo/ demo/
COPY --from=web /web/dist frontend/dist

ENV FRONTEND_DIST=/app/frontend/dist \
    DEMO_DATASET_PATH=/app/demo/retail_sales_2024_2025.csv \
    CELERY_TASK_ALWAYS_EAGER=true

EXPOSE 8000
CMD uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}
