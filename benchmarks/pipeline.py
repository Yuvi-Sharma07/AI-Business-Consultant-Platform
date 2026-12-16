"""Data pipeline and forecast benchmarks.

1. Cleaning and loading: generates sales CSVs of 10K, 100K and 1M rows (with
   duplicates and missing values, like real exports), then times the cleaning step,
   writing the table, and the dashboard summary and a forecast on the result. Each
   size runs in its own process so peak memory is measured cleanly.
2. Forecast accuracy: a rolling-origin backtest on the demo dataset. For each
   month from 12 to 21, the model sees only the months before it and forecasts the
   next 3; the forecasts are compared with what happened, against simple baselines.

Run from the repository root (uses DATABASE_URL, SQLite by default):
    python benchmarks/pipeline.py
    python benchmarks/pipeline.py --sizes 10000 100000
"""
import argparse
import json
import os
import resource
import subprocess
import sys
import tempfile
import time
import uuid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

PRODUCTS = {"Widget Alpha": 240, "Widget Beta": 180, "Gadget Gamma": 320, "Device Delta": 450, "Sensor Sigma": 95}
REGIONS = ["North", "South", "East", "West", "Central"]


def make_csv(rows: int, path: str, seed: int = 7):
    import numpy as np
    import pandas as pd

    rng = np.random.default_rng(seed)
    dates = pd.Timestamp("2024-01-01") + pd.to_timedelta(rng.integers(0, 731, rows), unit="D")
    products = rng.choice(list(PRODUCTS), rows)
    qty = rng.integers(1, 30, rows)
    price = np.array([PRODUCTS[p] for p in products])
    sales = (qty * price * rng.uniform(0.9, 1.1, rows)).round(2)
    df = pd.DataFrame({
        "Order Date": dates.strftime("%Y-%m-%d"),
        "Region": rng.choice(REGIONS, rows),
        "Product": products,
        "Sales": sales,
        "Profit": (sales * rng.uniform(0.15, 0.35, rows)).round(2),
        "Quantity": qty,
    })
    # Real exports are messy: about 1% duplicated rows and 0.5% empty cells
    dupes = df.sample(frac=0.01, random_state=seed)
    df = pd.concat([df, dupes], ignore_index=True)
    for col in ("Sales", "Profit"):
        df.loc[df.sample(frac=0.005, random_state=seed + len(col)).index, col] = None
    df.to_csv(path, index=False)


def run_size(rows: int) -> dict:
    """Runs in a child process: one dataset size, timings and peak memory."""
    from backend.app.core.database import engine
    from backend.app.services.cleaning_service import cleaning_service
    from backend.app.services.analysis_service import AnalysisService
    from backend.app.services.forecasting_service import ForecastingService
    from backend.app.services.dataset_service import write_table

    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "sales.csv")
        make_csv(rows, path)
        size_mb = os.path.getsize(path) / 2**20

        t0 = time.perf_counter()
        df, report = cleaning_service.analyze_and_clean(path)
        t_clean = time.perf_counter() - t0

        table = f"bench_{uuid.uuid4().hex[:8]}"
        t0 = time.perf_counter()
        write_table(df, table)  # the same code path an upload uses
        t_load = time.perf_counter() - t0

        def timed(fn, *a):
            t = time.perf_counter()
            fn(*a)
            return time.perf_counter() - t

        try:
            # The first request computes from the table; repeats come from the cache
            t_summary = timed(AnalysisService.get_summary_analytics, table, report["schema"])
            t_summary_again = timed(AnalysisService.get_summary_analytics, table, report["schema"])
            t_forecast = timed(ForecastingService.generate_forecast, table, "sales", "order_date", 12)
            t_forecast_again = timed(ForecastingService.generate_forecast, table, "sales", "order_date", 12)
        finally:
            from sqlalchemy import text
            with engine.begin() as conn:
                conn.execute(text(f'DROP TABLE IF EXISTS "{table}"'))

    peak_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024
    return {
        "rows": rows, "csv_mb": size_mb, "duplicates": report["duplicate_rows"],
        "clean_s": t_clean, "load_s": t_load, "summary_s": t_summary, "forecast_s": t_forecast,
        "summary_again_ms": t_summary_again * 1000, "forecast_again_ms": t_forecast_again * 1000,
        "peak_mb": peak_mb,
    }


def backtest(horizon: int = 3) -> None:
    import numpy as np
    import pandas as pd
    from sqlalchemy import text
    from backend.app.core.database import engine
    from backend.app.services.cleaning_service import cleaning_service
    from backend.app.services.forecasting_service import ForecastingService

    df, _ = cleaning_service.analyze_and_clean(os.path.join(ROOT, "demo", "retail_sales_2024_2025.csv"))
    df["order_date"] = pd.to_datetime(df["order_date"])
    df["month"] = df["order_date"].dt.to_period("M")
    monthly = df.groupby("month")["sales"].sum()
    months = list(monthly.index)

    errors = {"Ridge trend + seasonality (this app)": [], "Last month carried forward": [], "Same month last year": [], "Average of last 12 months": []}
    wins = 0
    origins = range(12, len(months) - horizon + 1)
    for cut in origins:
        train = df[df["month"] < months[cut]]
        actual = monthly.iloc[cut:cut + horizon].values
        history = monthly.iloc[:cut]

        table = f"bt_{uuid.uuid4().hex[:8]}"
        train.drop(columns=["month"]).to_sql(table, engine, index=False)
        try:
            result = ForecastingService.generate_forecast.__wrapped__(table, "sales", "order_date", horizon)
        finally:
            with engine.begin() as conn:
                conn.execute(text(f'DROP TABLE IF EXISTS "{table}"'))
        model = np.array([p["forecast"] for p in result["forecasts"] if p["forecast"] is not None])

        preds = {
            "Ridge trend + seasonality (this app)": model,
            "Last month carried forward": np.repeat(history.iloc[-1], horizon),
            "Same month last year": monthly.iloc[cut - 12:cut - 12 + horizon].values,
            "Average of last 12 months": np.repeat(history.iloc[-12:].mean(), horizon),
        }
        ape = {k: np.abs(v - actual) / actual * 100 for k, v in preds.items()}
        for k, v in ape.items():
            errors[k].extend(v)
        best_baseline = min(ape[k].mean() for k in ape if not k.startswith("Ridge"))
        wins += ape["Ridge trend + seasonality (this app)"].mean() < best_baseline

    print(f"Rolling-origin backtest on the demo dataset: {len(origins)} forecast origins, {horizon} months ahead each ({len(origins) * horizon} forecasts).\n")
    print("| Method | MAPE | Median APE |")
    print("|---|---:|---:|")
    for k, v in sorted(errors.items(), key=lambda kv: np.mean(kv[1])):
        print(f"| {k} | {np.mean(v):.1f}% | {np.median(v):.1f}% |")
    print(f"\nThe app's model beat the best baseline at {wins} of {len(origins)} origins.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sizes", nargs="*", type=int, default=[10_000, 100_000, 1_000_000])
    parser.add_argument("--child", type=int, help=argparse.SUPPRESS)
    parser.add_argument("--skip-backtest", action="store_true")
    args = parser.parse_args()

    if args.child:
        print(json.dumps(run_size(args.child)))
        return

    from backend.app.core.database import engine
    print(f"Database: {engine.dialect.name}\n")
    print("| Rows | CSV | Clean | Write table | Rows/s (clean + write) | Summary: first / repeat | Forecast: first / repeat | Peak memory |")
    print("|---:|---:|---:|---:|---:|---:|---:|---:|")
    for n in args.sizes:
        out = subprocess.run([sys.executable, __file__, "--child", str(n)], capture_output=True, text=True, check=True)
        r = json.loads(out.stdout.strip().splitlines()[-1])
        rate = r["rows"] / (r["clean_s"] + r["load_s"])
        print(
            f"| {r['rows']:,} | {r['csv_mb']:.1f} MB | {r['clean_s']:.2f} s | {r['load_s']:.2f} s | {rate:,.0f} "
            f"| {r['summary_s']:.2f} s / {r['summary_again_ms']:.1f} ms | {r['forecast_s']:.2f} s / {r['forecast_again_ms']:.1f} ms | {r['peak_mb']:,.0f} MB |",
            flush=True,
        )

    if not args.skip_backtest:
        print()
        backtest()


if __name__ == "__main__":
    main()
