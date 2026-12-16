import pandas as pd
from sqlalchemy import text
from typing import Dict, Any, List, Optional
from backend.app.core.database import engine
from backend.app.services.result_cache import cached_result

class AnalysisService:
    @staticmethod
    def map_columns(columns: List[str]) -> Dict[str, Optional[str]]:
        """
        Dynamically maps arbitrary column names to standard analytical targets
        using suffix and keyword matching.
        """
        mapping = {
            "date": None,
            "revenue": None,
            "profit": None,
            "product": None,
            "region": None,
            "quantity": None,
            "customer": None
        }
        
        cols_lower = [c.lower() for c in columns]
        
        # 1. Map Date
        for c, cl in zip(columns, cols_lower):
            if "date" in cl or "time" in cl or cl == "dt":
                mapping["date"] = c
                break
        
        # 2. Map Revenue / Sales
        for c, cl in zip(columns, cols_lower):
            if cl in ["revenue", "sales", "turnover", "amount", "gross_sales"]:
                mapping["revenue"] = c
                break
        if not mapping["revenue"]:  # Fallback
            for c, cl in zip(columns, cols_lower):
                if "revenue" in cl or "sales" in cl or "amount" in cl:
                    mapping["revenue"] = c
                    break

        # 3. Map Profit
        for c, cl in zip(columns, cols_lower):
            if cl in ["profit", "margin", "income", "net_profit"]:
                mapping["profit"] = c
                break
        if not mapping["profit"]:  # Fallback
            for c, cl in zip(columns, cols_lower):
                if "profit" in cl or "margin" in cl or "earnings" in cl:
                    mapping["profit"] = c
                    break

        # 4. Map Product / Category
        for c, cl in zip(columns, cols_lower):
            if cl in ["product", "category", "item", "sku", "product_name"]:
                mapping["product"] = c
                break
        if not mapping["product"]:  # Fallback
            for c, cl in zip(columns, cols_lower):
                if "product" in cl or "category" in cl or "item" in cl:
                    mapping["product"] = c
                    break

        # 5. Map Region
        for c, cl in zip(columns, cols_lower):
            if cl in ["region", "country", "state", "city", "location"]:
                mapping["region"] = c
                break
        if not mapping["region"]:  # Fallback
            for c, cl in zip(columns, cols_lower):
                if "region" in cl or "state" in cl or "city" in cl or "country" in cl:
                    mapping["region"] = c
                    break
                    
        # 6. Map Quantity
        for c, cl in zip(columns, cols_lower):
            if "qty" in cl or "quantity" in cl or "volume" in cl or "units" in cl:
                mapping["quantity"] = c
                break
                
        # 7. Map Customer
        for c, cl in zip(columns, cols_lower):
            if "customer" in cl or "client" in cl or "buyer" in cl:
                mapping["customer"] = c
                break

        return mapping

    @staticmethod
    def load_dataset_df(table_name: str) -> pd.DataFrame:
        """Loads dataset from dynamic SQL table into pandas DataFrame."""
        return pd.read_sql(f'SELECT * FROM "{table_name}"', engine)

    @staticmethod
    @cached_result()
    def get_summary_analytics(table_name: str, schema_def: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculates KPIs, top/worst products, region metrics, and trend series
        from the database table.
        """
        df = AnalysisService.load_dataset_df(table_name)
        columns = list(df.columns)
        mapping = AnalysisService.map_columns(columns)
        
        # Ensure we have date & revenue for time-based analysis
        revenue_col = mapping["revenue"]
        date_col = mapping["date"]
        profit_col = mapping["profit"]
        product_col = mapping["product"]
        region_col = mapping["region"]
        
        # If columns are missing, find numerical columns as fallback for revenue/profit
        num_cols = [c for c, t in schema_def.items() if t in ["INTEGER", "FLOAT"]]
        if not revenue_col and num_cols:
            revenue_col = num_cols[0]
        if not profit_col and len(num_cols) > 1:
            profit_col = num_cols[1]
            
        # Parse Dates
        if date_col:
            df[date_col] = pd.to_datetime(df[date_col], errors='coerce')
            df = df.dropna(subset=[date_col]).sort_values(by=date_col)

        # 1. Total Metrics
        total_revenue = float(df[revenue_col].sum()) if revenue_col else 0.0
        total_profit = float(df[profit_col].sum()) if profit_col else 0.0
        profit_margin = (total_profit / total_revenue) * 100 if total_revenue > 0 else 0.0
        
        # 2. Product Performance
        top_products = []
        worst_products = []
        if product_col and revenue_col:
            prod_rev = df.groupby(product_col)[revenue_col].sum().reset_index()
            prod_rev = prod_rev.sort_values(by=revenue_col, ascending=False)
            
            top_products = [
                {"name": str(row[product_col]), "revenue": float(row[revenue_col])}
                for _, row in prod_rev.head(5).iterrows()
            ]
            worst_products = [
                {"name": str(row[product_col]), "revenue": float(row[revenue_col])}
                for _, row in prod_rev.tail(5).iterrows()
            ]

        # 3. Regional Performance
        region_perf = []
        if region_col and revenue_col:
            reg_rev = df.groupby(region_col)[revenue_col].sum().reset_index()
            reg_rev = reg_rev.sort_values(by=revenue_col, ascending=False)
            
            region_perf = [
                {"region": str(row[region_col]), "revenue": float(row[revenue_col])}
                for _, row in reg_rev.iterrows()
            ]

        # 4. Monthly Trend
        monthly_trend = []
        if date_col and revenue_col:
            df['year_month'] = df[date_col].dt.to_period('M').astype(str)
            group_cols = ['year_month']
            agg_dict = {revenue_col: 'sum'}
            if profit_col:
                agg_dict[profit_col] = 'sum'
            
            trend_df = df.groupby(group_cols).agg(agg_dict).reset_index()
            trend_df = trend_df.sort_values(by='year_month')
            
            for _, row in trend_df.iterrows():
                point = {
                    "period": str(row['year_month']),
                    "revenue": float(row[revenue_col])
                }
                if profit_col:
                    point["profit"] = float(row[profit_col])
                monthly_trend.append(point)

        # 5. Customer Segments (Fallback to Categorical variables if not explicit)
        segments = []
        segment_col = mapping["customer"] or region_col
        if segment_col and revenue_col:
            seg_rev = df.groupby(segment_col)[revenue_col].sum().reset_index()
            segments = [
                {"segment": str(row[segment_col]), "revenue": float(row[revenue_col])}
                for _, row in seg_rev.head(5).iterrows()
            ]

        # 6. Growth calculation (comparing last month to prior month)
        growth_rate = 0.0
        if len(monthly_trend) >= 2:
            last_val = monthly_trend[-1]["revenue"]
            prev_val = monthly_trend[-2]["revenue"]
            if prev_val > 0:
                growth_rate = ((last_val - prev_val) / prev_val) * 100

        return {
            "mapped_columns": mapping,
            "kpis": {
                "total_revenue": total_revenue,
                "total_profit": total_profit,
                "profit_margin": profit_margin,
                "growth_rate": growth_rate
            },
            "top_products": top_products,
            "worst_products": worst_products,
            "region_performance": region_perf,
            "monthly_trend": monthly_trend,
            "customer_segments": segments
        }

analysis_service = AnalysisService()
