import pandas as pd
import numpy as np
from typing import Dict, Any, List
from sklearn.linear_model import Ridge
from backend.app.services.analysis_service import AnalysisService
from backend.app.services.result_cache import cached_result

class ForecastingService:
    @staticmethod
    @cached_result()
    def generate_forecast(table_name: str, target_col: str, date_col: str, periods: int = 12) -> Dict[str, Any]:
        """
        Groups data by month, builds trend and seasonality features, fits a Ridge model,
        and projects future values along with lower/upper confidence bounds.
        """
        # Load data
        df = AnalysisService.load_dataset_df(table_name)
        
        # Parse dates and clean
        df[date_col] = pd.to_datetime(df[date_col], errors='coerce')
        df = df.dropna(subset=[date_col, target_col])
        
        # Convert target to float
        df[target_col] = df[target_col].astype(float)
        
        # Aggregate monthly
        df['period_dt'] = df[date_col].dt.to_period('M')
        monthly_data = df.groupby('period_dt')[target_col].sum().reset_index()
        monthly_data['date'] = monthly_data['period_dt'].dt.to_timestamp()
        monthly_data = monthly_data.sort_values(by='date').reset_index(drop=True)
        
        n_historical = len(monthly_data)
        if n_historical < 3:
            raise ValueError("Insufficient data points for forecasting. Need at least 3 historical months.")
            
        # Feature Engineering: Linear Trend and Cyclical Seasonality
        monthly_data['trend_idx'] = np.arange(n_historical)
        monthly_data['month_num'] = monthly_data['date'].dt.month
        
        # Sin/Cos Encoding of month for smooth seasonal loop
        monthly_data['sin_month'] = np.sin(2 * np.pi * monthly_data['month_num'] / 12)
        monthly_data['cos_month'] = np.cos(2 * np.pi * monthly_data['month_num'] / 12)
        
        X_train = monthly_data[['trend_idx', 'sin_month', 'cos_month']].values
        y_train = monthly_data[target_col].values
        
        # Fit Ridge regression
        model = Ridge(alpha=1.0)
        model.fit(X_train, y_train)
        
        # Calculate residual variance
        y_pred_train = model.predict(X_train)
        residuals = y_train - y_pred_train
        residual_std = np.std(residuals) if len(residuals) > 1 else (0.1 * np.mean(y_train))
        
        # Build future dates
        last_date = monthly_data['date'].iloc[-1]
        future_dates = [last_date + pd.DateOffset(months=i) for i in range(1, periods + 1)]
        
        future_trend_idx = np.arange(n_historical, n_historical + periods)
        future_months = [d.month for d in future_dates]
        future_sin = np.sin(2 * np.pi * np.array(future_months) / 12)
        future_cos = np.cos(2 * np.pi * np.array(future_months) / 12)
        
        X_future = np.column_stack([future_trend_idx, future_sin, future_cos])
        y_forecast = model.predict(X_future)
        
        # Assemble Forecast Points
        forecast_points = []
        
        # Add historical points
        for i, row in monthly_data.iterrows():
            forecast_points.append({
                "date": row['date'].strftime('%Y-%m'),
                "historical": float(row[target_col]),
                "forecast": None,
                "lower_bound": None,
                "upper_bound": None
            })
            
        # Add future forecast points
        for idx, (f_date, f_val) in enumerate(zip(future_dates, y_forecast)):
            # Prevent negative forecasts for columns like sales
            f_val_clean = max(0.0, float(f_val))
            lower_b = max(0.0, float(f_val_clean - 1.96 * residual_std))
            upper_b = float(f_val_clean + 1.96 * residual_std)
            
            forecast_points.append({
                "date": f_date.strftime('%Y-%m'),
                "historical": None,
                "forecast": f_val_clean,
                "lower_bound": lower_b,
                "upper_bound": upper_b
            })
            
        # Insights Generation
        slope = model.coef_[0]
        avg_historical = np.mean(y_train)
        projected_avg = np.mean(y_forecast)
        pct_change = ((projected_avg - y_train[-1]) / y_train[-1] * 100) if y_train[-1] > 0 else 0.0
        
        trend_direction = "upward" if slope > 0 else "downward"
        growth_statement = f"The model detects a long-term {trend_direction} trend with a slope coefficient of {slope:.2f} units per month."
        
        insights = [
            growth_statement,
            f"Average projected target over next {periods} periods is {projected_avg:.2f} (compared to historical average of {avg_historical:.2f}).",
            f"Forecasted values indicate a {pct_change:.1f}% shift compared to the most recent historical month."
        ]
        
        metrics = {
            "slope": float(slope),
            "mae": float(np.mean(np.abs(residuals))),
            "rmse": float(np.sqrt(np.mean(residuals ** 2))),
            "historical_mean": float(avg_historical),
            "projected_mean": float(projected_avg)
        }
        
        return {
            "forecasts": forecast_points,
            "metrics": metrics,
            "insights": insights
        }

forecasting_service = ForecastingService()
