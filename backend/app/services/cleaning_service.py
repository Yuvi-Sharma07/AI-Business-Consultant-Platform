import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple

class CleaningService:
    @staticmethod
    def analyze_and_clean(file_path: str) -> Tuple[pd.DataFrame, Dict[str, Any]]:
        """
        Reads a CSV, analyzes it for data issues, runs automated cleaning, 
        and returns the cleaned DataFrame along with a cleaning report.
        """
        # Load the CSV
        df = pd.read_csv(file_path)
        
        initial_rows, initial_cols = df.shape
        report = {
            "initial_rows": initial_rows,
            "initial_columns": initial_cols,
            "missing_values": {},
            "duplicate_rows": 0,
            "outliers": {},
            "data_types": {},
            "cleaning_actions": []
        }
        
        # 1. Detect Duplicates
        duplicate_count = int(df.duplicated().sum())
        report["duplicate_rows"] = duplicate_count
        if duplicate_count > 0:
            df = df.drop_duplicates().reset_index(drop=True)
            report["cleaning_actions"].append(f"Removed {duplicate_count} duplicate rows.")
            
        # 2. Analyze Types and Columns
        cleaned_columns = {}
        for col in df.columns:
            # Strip spaces from column names to make them SQL friendly
            new_col_name = col.strip().lower().replace(" ", "_").replace("-", "_").replace("(", "").replace(")", "")
            cleaned_columns[col] = new_col_name
        df = df.rename(columns=cleaned_columns)
        
        # Detect and normalize dates
        for col in df.columns:
            # If the column name looks like a date, or if contents look like dates
            if "date" in col.lower() or df[col].dtype == "object":
                try:
                    # Check if it parses as date
                    temp_dates = pd.to_datetime(df[col], errors='coerce')
                    # If more than 60% parsed successfully, convert the column
                    if temp_dates.notna().sum() > 0.6 * len(df):
                        df[col] = temp_dates
                        report["data_types"][col] = "datetime"
                        continue
                except:
                    pass
            
            # Save data type info
            if pd.api.types.is_numeric_dtype(df[col]):
                report["data_types"][col] = "numeric"
            else:
                report["data_types"][col] = "text"

        # 3. Detect and Impute Missing Values
        for col in df.columns:
            missing_count = int(df[col].isna().sum())
            if missing_count > 0:
                report["missing_values"][col] = missing_count
                
                # Simple Imputation: Median for numeric, Mode for categorical/text, Forward Fill for Date
                if pd.api.types.is_numeric_dtype(df[col]):
                    median_val = df[col].median()
                    df[col] = df[col].fillna(median_val)
                    report["cleaning_actions"].append(f"Imputed {missing_count} missing values in '{col}' using median ({median_val}).")
                elif pd.api.types.is_datetime64_any_dtype(df[col]):
                    df[col] = df[col].ffill().bfill()
                    report["cleaning_actions"].append(f"Imputed {missing_count} missing dates in '{col}' using forward/backward fill.")
                else:
                    mode_val = df[col].mode().iloc[0] if not df[col].mode().empty else "Unknown"
                    df[col] = df[col].fillna(mode_val)
                    report["cleaning_actions"].append(f"Imputed {missing_count} missing values in '{col}' using mode ('{mode_val}').")

        # 4. Outlier Detection & Treatment (Using IQR)
        for col in df.columns:
            if pd.api.types.is_numeric_dtype(df[col]) and not col.endswith("id"):
                q1 = df[col].quantile(0.25)
                q3 = df[col].quantile(0.75)
                iqr = q3 - q1
                lower_bound = q1 - 1.5 * iqr
                upper_bound = q3 + 1.5 * iqr
                
                outliers_mask = (df[col] < lower_bound) | (df[col] > upper_bound)
                outlier_count = int(outliers_mask.sum())
                
                if outlier_count > 0:
                    report["outliers"][col] = outlier_count
                    # Clip/Cap the outliers to the upper/lower bounds
                    df[col] = df[col].clip(lower_bound, upper_bound)
                    report["cleaning_actions"].append(f"Capped {outlier_count} outliers in numerical column '{col}' to bounds [{round(lower_bound, 2)}, {round(upper_bound, 2)}].")

        # Final dimensions
        final_rows, final_cols = df.shape
        report["final_rows"] = final_rows
        report["final_columns"] = final_cols
        
        # Build schema mapping for future dynamic database tables
        schema_def = {}
        for col in df.columns:
            col_type = df[col].dtype
            if pd.api.types.is_integer_dtype(col_type):
                schema_def[col] = "INTEGER"
            elif pd.api.types.is_float_dtype(col_type):
                schema_def[col] = "FLOAT"
            elif pd.api.types.is_datetime64_any_dtype(col_type):
                schema_def[col] = "TIMESTAMP"
            else:
                schema_def[col] = "VARCHAR(255)"
                
        report["schema"] = schema_def
        
        return df, report

cleaning_service = CleaningService()
