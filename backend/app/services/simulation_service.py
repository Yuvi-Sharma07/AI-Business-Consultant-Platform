import pandas as pd
import numpy as np
from typing import Dict, Any, List
from backend.app.services.analysis_service import AnalysisService

class SimulationService:
    @staticmethod
    def run_scenario(table_name: str, target_col: str, date_col: str, modifiers: Dict[str, float]) -> Dict[str, Any]:
        """
        Applies multipliers/elasticities based on user input modifiers
        and projects shifts in the target variable over the timeline.
        """
        df = AnalysisService.load_dataset_df(table_name)
        
        # Ensure dates are parsed
        df[date_col] = pd.to_datetime(df[date_col], errors='coerce')
        df = df.dropna(subset=[date_col, target_col])
        df[target_col] = df[target_col].astype(float)
        
        # Calculate base aggregated series
        df['period_dt'] = df[date_col].dt.to_period('M')
        base_grouped = df.groupby('period_dt')[target_col].sum().reset_index()
        base_grouped['date'] = base_grouped['period_dt'].dt.to_timestamp().dt.strftime('%Y-%m')
        
        # Modifiers input parsing
        price_mod = modifiers.get("price", 0.0) / 100.0          # e.g. -10% -> -0.10
        marketing_mod = modifiers.get("marketing", 0.0) / 100.0  # e.g. +20% -> +0.20
        discount_mod = modifiers.get("discount", 0.0) / 100.0    # e.g. +5% -> +0.05
        
        # Determine simulation multiplier based on economic heuristics
        # Price elasticity of demand (Standard: -1.5)
        # Volume change = price_change * elasticity
        price_elasticity = -1.5
        volume_multiplier_from_price = 1.0 + (price_mod * price_elasticity)
        
        # Net price change
        net_price_multiplier = 1.0 + price_mod
        
        # Revenue impact of price change = volume_change * price_change
        revenue_multiplier_from_price = volume_multiplier_from_price * net_price_multiplier
        
        # Marketing efficiency multiplier (Standard ROI: +0.25 volume increase per unit spend increase)
        revenue_multiplier_from_marketing = 1.0 + (marketing_mod * 0.25)
        
        # Discount multiplier (similar to price but lower conversion: e.g. -1.0 elasticity)
        volume_multiplier_from_discount = 1.0 + (discount_mod * -1.0)
        net_revenue_multiplier_from_discount = volume_multiplier_from_discount * (1.0 - discount_mod)
        
        # Combined compound impact multiplier
        net_multiplier = revenue_multiplier_from_price * revenue_multiplier_from_marketing * net_revenue_multiplier_from_discount
        
        # Generate simulated column
        df['simulated_target'] = df[target_col] * net_multiplier
        
        sim_grouped = df.groupby('period_dt')['simulated_target'].sum().reset_index()
        sim_grouped['date'] = sim_grouped['period_dt'].dt.to_timestamp().dt.strftime('%Y-%m')
        
        # Summaries
        original_sum = float(df[target_col].sum())
        simulated_sum = float(df['simulated_target'].sum())
        percentage_change = ((simulated_sum - original_sum) / original_sum * 100) if original_sum > 0 else 0.0
        
        # Format output series
        original_series = [
            {"date": row["date"], "value": float(row[target_col])}
            for _, row in base_grouped.iterrows()
        ]
        
        simulated_series = [
            {"date": row["date"], "value": float(row["simulated_target"])}
            for _, row in sim_grouped.iterrows()
        ]
        
        # Generate Insights
        insights = []
        if price_mod != 0:
            direction = "decrease" if price_mod < 0 else "increase"
            vol_dir = "rise" if price_mod < 0 else "fall"
            insights.append(
                f"A {abs(price_mod*100):.1f}% {direction} in pricing is simulated to cause a "
                f"{abs((volume_multiplier_from_price-1)*100):.1f}% {vol_dir} in sales volume, "
                f"yielding a net revenue modifier of {revenue_multiplier_from_price:.3f}x."
            )
            
        if marketing_mod != 0:
            direction = "expanding" if marketing_mod > 0 else "reducing"
            insights.append(
                f"By {direction} marketing budgets by {abs(marketing_mod*100):.1f}%, sales conversion rate "
                f"adjusts, contributing a positive {abs((revenue_multiplier_from_marketing-1)*100):.1f}% volume scale."
            )
            
        if percentage_change > 0:
            insights.append(
                f"Overall, the simulated interventions are projected to generate an additional "
                f"${(simulated_sum - original_sum):,.2f} in sales, growing top-line metrics by {percentage_change:.2f}%."
            )
        else:
            insights.append(
                f"Interventions decrease total revenue by ${abs(simulated_sum - original_sum):,.2f} "
                f"({percentage_change:.2f}%) due to profit margin squeeze overriding volume growth."
            )
            
        insights.append(
            "Recommendation: Balance pricing adjustments with targeted marketing campaigns to maximize the "
            "cross-elasticity curves."
        )

        return {
            "original_sum": original_sum,
            "simulated_sum": simulated_sum,
            "percentage_change": percentage_change,
            "original_series": original_series,
            "simulated_series": simulated_series,
            "insights": insights
        }

simulation_service = SimulationService()
