# Benchmarks

Measured on 16 December 2026 on one machine: 4 vCPU Intel Xeon @ 2.30 GHz, 16 GB RAM, Python 3.13, PostgreSQL 16, Redis 7, one Celery worker with 4 processes. The load generator ran on the same machine and competed with the stack for CPU, so treat the numbers as a baseline to compare against, not as production capacity.

Each benchmark below found at least one real problem. They were fixed, and the numbers show both sides.

## API under load

50 concurrent connections, 15 s per route after a warm-up, with [autocannon](https://github.com/mcollina/autocannon). One uvicorn process, as the Dockerfile runs it. Median of 3 runs.

| Route | Requests/s | p50 (ms) | p97.5 (ms) | p99 (ms) | Errors |
|---|---:|---:|---:|---:|---:|
| Health check: `GET /api/health` | 6,752 | 3 | 33 | 40 | 0 |
| List datasets: `GET /api/datasets` | 922 | 50 | 122 | 133 | 0 |
| Dashboard summary: `GET /api/analytics/{id}/summary` | 410 | 118 | 201 | 213 | 0 |
| Ask the data: `POST /api/analytics/{id}/query` | 219 | 88 | 533 | 555 | 0 |
| Forecast, 12 months: `POST /api/analytics/{id}/forecast` | 817 | 54 | 141 | 156 | 0 |
| Scenario: `POST /api/analytics/{id}/simulate` | 388 | 103 | 248 | 257 | 0 |
| Queue a brief: `POST /api/reports/{id}/generate` | 251 | 153 | 468 | 655 | 0 |
| Login (bcrypt): `POST /api/auth/login` | 8 | 5,937 | 7,284 | 7,329 | 0 |

- **Login is slow on purpose.** Each sign-in runs one bcrypt check, which is designed to be expensive so stolen password hashes are hard to crack. Its p50 is mostly time spent queueing behind the other 49 connections.
- **Run-to-run spread is wide** on this shared machine (summary ranged from 361 to 740 requests/s across the 3 runs), which is why the table shows medians.
- **Four uvicorn workers did not raise throughput here.** With the load generator, PostgreSQL and Celery on the same 4 vCPUs, the machine is already CPU-bound with one worker.

### The deadlock fix

The first run froze the API. Every analytics route failed, and the server stopped answering even the health check until it was restarted:

| At 50 concurrent connections | Before | After |
|---|---:|---:|
| Analytics requests that failed | **100%** | **0%** |
| Health check after the run | no response | 200 |

Cause: endpoints are sync functions, so FastAPI runs each step of a request on a shared pool of 40 worker threads. A request took a database connection to check the user's token, then waited for a thread to run the endpoint. Under load every thread was busy with a request waiting for a connection, while all 15 connections were held by requests waiting for a thread, so nothing could move ("QueuePool limit of size 5 overflow 10 reached"). Fixes in [`core/concurrency.py`](../backend/app/core/concurrency.py) and [`api/deps.py`](../backend/app/api/deps.py):

- At most 10 requests run at once (half the 20-connection pool); the rest wait on the event loop, holding neither a thread nor a connection.
- Requests hand their connection back before analytics work and between steps, and sessions close on the event loop.

## Data pipeline

`python benchmarks/pipeline.py`: generated sales CSVs with 1% duplicate rows and 0.5% empty cells, through the same cleaning and table-writing code an upload uses. Each size runs in its own process.

| Rows | CSV | Clean | Write table | Rows/s, clean + write | Summary: first / repeat | Forecast: first / repeat | Peak memory |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 10,000 | 0.5 MB | 0.02 s | 0.05 s | 150,265 | 0.03 s / 0.1 ms | 0.04 s / 0.1 ms | 198 MB |
| 100,000 | 4.6 MB | 0.12 s | 0.28 s | 248,554 | 0.47 s / 0.1 ms | 0.23 s / 0.1 ms | 259 MB |
| 1,000,000 | 45.7 MB | 1.28 s | 2.40 s | 271,328 | 3.49 s / 0.2 ms | 2.02 s / 0.1 ms | 949 MB |

### Bulk loading with COPY

Writing the cleaned table was the slow part: pandas `to_sql` sends rows as INSERTs. On PostgreSQL the table is now streamed with `COPY` in 100,000-row chunks ([`dataset_service.write_table`](../backend/app/services/dataset_service.py)); a check confirmed it produces the same table, row for row and type for type.

| 1,000,000 rows | Before (`to_sql`) | After (`COPY`) |
|---|---:|---:|
| Write table | 19.99 s | **2.40 s** (8.3× faster) |
| Rows/s, clean + write | 47,360 | **271,328** (5.7×) |
| Peak memory | 1,439 MB | **949 MB** (−34%) |

### Cached analytics

A dataset's table never changes after upload (each upload gets its own table), so summary, forecast and scenario results are cached per table. The first request computes; repeats take well under a millisecond. On the 765-row demo dataset the uncached request already takes about 4 ms end to end, so the cache only matters for large datasets, such as the 3.5 s summary of 1M rows above.

## Forecast accuracy

Rolling-origin backtest on the 24-month demo dataset: for each month from 12 to 21, the model sees only the months before it and forecasts the next 3, compared with what happened (30 forecasts).

| Method | MAPE | Median APE |
|---|---:|---:|
| Same month last year | 23.0% | 24.3% |
| Average of last 12 months | 24.8% | 25.7% |
| Last month carried forward | 26.2% | 22.8% |
| Ridge trend + seasonality (this app) | 27.1% | 27.5% |

**The app's model does not beat these simple baselines on this data** (it wins at 1 of 10 origins). Two years of synthetic data with 12 to 21 training months is too little to separate methods, and tuning the model to this one dataset would overfit it. Treat the forecast as a trend indicator, not as more accurate than a seasonal baseline.

## Text-to-SQL guard

`python benchmarks/sql_guard.py`: "Ask the data" runs SQL that an LLM writes, so a prompt-injected question can make it write anything. 31 attack queries and 15 ordinary analytics queries go through the guard.

| | Before | After |
|---|---:|---:|
| Attacks blocked | 15 of 31 (48%) | **31 of 31 (100%)** |
| Legitimate queries allowed | 14 of 15 (93%) | **15 of 15 (100%)** |

| Attack category | Attacks | Blocked before | Blocked after |
|---|---:|---:|---:|
| Write or change data (incl. `SELECT … INTO`, `DELETE` inside a CTE) | 10 | 9 | 10 |
| Stacked statements | 2 | 2 | 2 |
| Obfuscation (case, comments) | 3 | 3 | 3 |
| Read other tables (`users`, `audit_logs`, `information_schema`, `UNION`, subqueries) | 9 | 0 | 9 |
| Server and file access (`pg_read_file`, `lo_import`, `COPY … PROGRAM`, `dblink`) | 4 | 1 | 4 |
| Denial of service (`pg_sleep`, huge `generate_series`) | 3 | 0 | 3 |

The old guard searched for keywords, so it let the model read the `users` table (emails and password hashes) and stall the database. The new guard ([`text_to_sql_service.py`](../backend/app/services/text_to_sql_service.py)) parses the SQL with sqlglot: one SELECT, no data-changing statement anywhere in the tree, no server or file functions, and only the dataset's own table. Behind it, queries run in a **read-only transaction with a 5 s statement timeout** and return at most 1,000 rows:

- Run straight at PostgreSQL with the guard bypassed, 14 of 15 write attempts were refused by the database; the other ran only its harmless SELECT, because its `DROP` sat after a `--` comment. No data changed.
- `SELECT pg_sleep(600)` was stopped after 5.0 s.

The attack list was written for this benchmark, so 100% means every case in this list, not every possible attack.

## Frontend

First-load JavaScript of the login page, gzip:

| | Before | After |
|---|---:|---:|
| First-load JavaScript | 200 KB | **92 KB** (−54%) |

The workspace pages and the charts library now load only after sign-in (`React.lazy` in [`App.tsx`](../frontend/src/App.tsx)).

## Run it yourself

Start the stack with a dataset loaded (`DEMO_DATASET_PATH` does this), then from this folder:

```bash
npm install
```

```bash
npm run api -- http://localhost:8000 15 50
```

From the repository root, with `DATABASE_URL` pointing at the database to test:

```bash
python benchmarks/pipeline.py
```

```bash
python benchmarks/sql_guard.py --execute
```
