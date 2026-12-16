import re
import pandas as pd
from sqlalchemy import text
from typing import Dict, Any, Iterable, List, Optional
import sqlglot
from sqlglot import exp
import openai
import google.generativeai as genai
from backend.app.core.config import settings
from backend.app.core.database import engine

class TextToSQLService:
    # Statement types that change data or the server, wherever they appear in the tree
    FORBIDDEN_NODES = (
        exp.Insert, exp.Update, exp.Delete, exp.Drop, exp.Create, exp.Alter, exp.Merge,
        exp.Command, exp.Copy, exp.TruncateTable, exp.Grant,
    )
    # Functions that reach the server, the file system or other databases, or can stall it
    FORBIDDEN_FUNCTION_PREFIXES = ("pg_", "lo_", "dblink", "current_setting", "set_config", "query_to_xml")
    MAX_ROWS = 1000
    STATEMENT_TIMEOUT_MS = 5000

    @staticmethod
    def validate_sql(sql_query: str, allowed_tables: Optional[Iterable[str]] = None) -> bool:
        """
        Returns True only for a single read-only SELECT.

        The SQL is parsed, not just searched for keywords: it must be one SELECT (or a
        UNION of SELECTs), with no data-changing statement anywhere inside it (such as
        a DELETE hidden in a CTE or SELECT ... INTO), and no server, file or network
        functions. With allowed_tables, it may read only those tables and its own CTEs,
        so a prompt-injected question can't read users or audit_logs.
        """
        clean_query = sql_query.strip().lower()
        if not (clean_query.startswith("select") or clean_query.startswith("with")):
            return False
        if ";" in clean_query:  # one statement only
            return False

        try:
            statements = sqlglot.parse(sql_query)
        except sqlglot.errors.ParseError:
            return False
        if len(statements) != 1 or statements[0] is None:
            return False
        tree = statements[0]
        if not isinstance(tree, (exp.Select, exp.SetOperation)):
            return False

        if any(tree.find_all(*TextToSQLService.FORBIDDEN_NODES)):
            return False
        if any(select.args.get("into") for select in tree.find_all(exp.Select)):
            return False

        for func in tree.find_all(exp.Func):
            name = (func.name if isinstance(func, exp.Anonymous) else func.sql_name()).lower()
            if name.startswith(TextToSQLService.FORBIDDEN_FUNCTION_PREFIXES) or "generate_series" in name:
                return False

        if allowed_tables is not None:
            allowed = {t.lower() for t in allowed_tables}
            allowed |= {cte.alias.lower() for cte in tree.find_all(exp.CTE)}
            for table in tree.find_all(exp.Table):
                # No table functions, no schema-qualified names, only the dataset's table
                if not table.name or table.db or table.catalog or table.name.lower() not in allowed:
                    return False

        return True

    @staticmethod
    def run_readonly(sql_query: str) -> List[Dict[str, Any]]:
        """
        Runs a query so the database itself refuses writes and long runs, in case
        anything gets past validate_sql. On PostgreSQL it runs in a READ ONLY
        transaction with a statement timeout; on SQLite the connection is switched to
        query-only mode for the duration. Returns at most MAX_ROWS rows.
        """
        with engine.connect() as conn:
            dialect = engine.dialect.name
            if dialect == "postgresql":
                conn.execute(text("SET TRANSACTION READ ONLY"))
                conn.execute(text(f"SET LOCAL statement_timeout = {TextToSQLService.STATEMENT_TIMEOUT_MS}"))
            elif dialect == "sqlite":
                conn.exec_driver_sql("PRAGMA query_only = ON")
            try:
                result = conn.execute(text(sql_query))
                return [dict(row._mapping) for row in result.fetchmany(TextToSQLService.MAX_ROWS)]
            finally:
                conn.rollback()
                if dialect == "sqlite":
                    conn.exec_driver_sql("PRAGMA query_only = OFF")

    @staticmethod
    def clean_llm_sql(sql: str) -> str:
        """Removes markdown code blocks or wrapping quotes returned by LLMs."""
        sql = sql.replace("```sql", "").replace("```", "")
        sql = sql.replace("\n", " ").strip()
        if sql.endswith(";"):
            sql = sql[:-1]
        return sql

    @staticmethod
    def get_heuristic_query(table_name: str, schema_def: Dict[str, str], question: str) -> Dict[str, Any]:
        """
        Heuristic fallback when no AI APIs are available. Matches keywords
        to generate standard SQL reports and executive summaries.
        """
        q = question.lower()
        cols = list(schema_def.keys())
        
        # Heuristically detect metric and dimension
        rev_col = next((c for c in cols if c in ["revenue", "sales", "turnover", "amount", "gross_sales"]), None)
        profit_col = next((c for c in cols if c in ["profit", "margin", "income"]), None)
        prod_col = next((c for c in cols if c in ["product", "category", "item", "sku"]), None)
        reg_col = next((c for c in cols if c in ["region", "country", "state", "city"]), None)
        date_col = next((c for c in cols if "date" in c or "time" in c or c == "dt"), None)
        
        # Metric selection
        metric = profit_col if ("profit" in q or "margin" in q) and profit_col else rev_col
        if not metric:
            # Fallback to count or first numeric
            metric = next((c for c, t in schema_def.items() if t in ["INTEGER", "FLOAT"]), "*")
            
        sql_query = f'SELECT * FROM "{table_name}" LIMIT 10'
        explanation = "Displaying the top 10 raw rows of the dataset as a generic summary."
        visual = {"type": "bar", "x": cols[0], "y": cols[1] if len(cols) > 1 else cols[0]}
        
        if "product" in q or "item" in q or "category" in q:
            if prod_col and metric:
                sql_query = f'SELECT "{prod_col}" as product, SUM("{metric}") as total_metric FROM "{table_name}" GROUP BY "{prod_col}" ORDER BY total_metric DESC LIMIT 5'
                explanation = f"Calculated the top performing products/categories based on total {metric} values."
                visual = {"type": "bar", "x": "product", "y": "total_metric"}
                
        elif "region" in q or "city" in q or "state" in q or "country" in q:
            target = reg_col or prod_col
            if target and metric:
                sql_query = f'SELECT "{target}" as region, SUM("{metric}") as total_metric FROM "{table_name}" GROUP BY "{target}" ORDER BY total_metric DESC'
                explanation = f"Analyzed regional performance, sorting by total {metric} values."
                visual = {"type": "pie", "x": "region", "y": "total_metric"}
                
        elif "trend" in q or "month" in q or "over time" in q or "year" in q:
            if date_col and metric:
                # If SQLite, use strftime, otherwise standard formatting. Let's make it SQLite safe.
                if settings.DATABASE_URL.startswith("sqlite"):
                    sql_query = f'SELECT strftime(\'%Y-%m\', "{date_col}") as period, SUM("{metric}") as total_metric FROM "{table_name}" GROUP BY period ORDER BY period'
                else:
                    sql_query = f'SELECT to_char("{date_col}", \'YYYY-MM\') as period, SUM("{metric}") as total_metric FROM "{table_name}" GROUP BY period ORDER BY period'
                explanation = f"Time-series trend analysis showing the historical aggregation of {metric}."
                visual = {"type": "line", "x": "period", "y": "total_metric"}

        return {
            "sql": sql_query,
            "explanation": explanation,
            "visual": visual
        }

    @classmethod
    def generate_sql_and_explain(cls, table_name: str, schema_def: Dict[str, str], question: str) -> Dict[str, Any]:
        """
        Translates query -> generates SQL -> validates -> executes -> explains -> recommends.
        """
        # Formulate Schema context
        schema_ctx = ", ".join([f'"{col}" ({dtype})' for col, dtype in schema_def.items()])
        dialect = "SQLite" if settings.DATABASE_URL.startswith("sqlite") else "PostgreSQL"
        
        sql_prompt = (
            f"You are a Senior BI Analytics Agent. Translate this question into a read-only SQL query.\n"
            f"Database Dialect: {dialect}\n"
            f"Table Name: \"{table_name}\"\n"
            f"Schema: {schema_ctx}\n"
            f"Question: \"{question}\"\n"
            f"Instructions:\n"
            f"1. Generate ONLY the executable SQL query. No markdown formatting, no comments, no extra text.\n"
            f"2. Ensure the query is strictly a read-only SELECT statement.\n"
            f"3. Avoid operations that mutate the schema or data.\n"
            f"4. Add a reasonable LIMIT (e.g. LIMIT 50) if the result set is large.\n"
        )
        
        generated_sql = ""
        
        # Check for Gemini API key
        if settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your-gemini-api-key-here":
            try:
                genai.configure(api_key=settings.GEMINI_API_KEY)
                model = genai.GenerativeModel('gemini-1.5-flash')
                response = model.generate_content(sql_prompt)
                generated_sql = cls.clean_llm_sql(response.text)
            except Exception as e:
                print(f"Gemini SQL Generation failed: {str(e)}")

        # Fallback to OpenAI API key
        if not generated_sql and settings.OPENAI_API_KEY and settings.OPENAI_API_KEY != "your-openai-api-key-here":
            try:
                openai.api_key = settings.OPENAI_API_KEY
                response = openai.chat.completions.create(
                    model="gpt-4-turbo",
                    messages=[{"role": "user", "content": sql_prompt}],
                    temperature=0.0
                )
                generated_sql = cls.clean_llm_sql(response.choices[0].message.content)
            except Exception as e:
                print(f"OpenAI SQL Generation failed: {str(e)}")
                
        # Heuristic fallback if both APIs fail or keys are placeholder/missing
        heuristics = None
        if not generated_sql:
            heuristics = cls.get_heuristic_query(table_name, schema_def, question)
            generated_sql = heuristics["sql"]
            
        # Secure Validation Check: one read-only SELECT on this dataset's table only
        if not cls.validate_sql(generated_sql, allowed_tables=[table_name]):
            # If generated query was blocked, fallback to safe limit query
            generated_sql = f'SELECT * FROM "{table_name}" LIMIT 5'

        # Execute query (read-only, time-limited, row-capped)
        results = []
        try:
            results = cls.run_readonly(generated_sql)
        except Exception as e:
            # If query failed execution (syntax issue etc.), load simple summary
            error_msg = str(e)
            generated_sql = f'SELECT * FROM "{table_name}" LIMIT 5'
            results = cls.run_readonly(generated_sql)
                
        # Generate executive explanation
        explanation = ""
        recommendations = []
        suggested_visualizations = []
        
        explain_prompt = (
            f"You are a McKinsey/Bain Business Consultant. Analyze these SQL results and formulate an executive explanation.\n"
            f"User Question: \"{question}\"\n"
            f"SQL Query Executed: {generated_sql}\n"
            f"SQL Results Data: {str(results[:20])} (truncated for context)\n"
            f"Output format:\n"
            f"1. Executive Explanation: A concise explanation (2-3 paragraphs max) of what this data means, why it happened, and its business impact.\n"
            f"2. Recommendations: 3 actionable recommendations (numbered list).\n"
            f"3. Visualization: Recommend a chart type (line, bar, or pie) and identify which keys map to X-axis and Y-axis.\n"
        )
        
        # Check for Gemini explanation
        if settings.GEMINI_API_KEY and settings.GEMINI_API_KEY != "your-gemini-api-key-here":
            try:
                model = genai.GenerativeModel('gemini-1.5-flash')
                response = model.generate_content(explain_prompt)
                full_text = response.text
                
                # Simple parser for the output sections
                parts = full_text.split("Recommendations:")
                explanation = parts[0].replace("Executive Explanation:", "").strip()
                
                if len(parts) > 1:
                    reco_part = parts[1].split("Visualization:")
                    recos_raw = reco_part[0].strip().split("\n")
                    recommendations = [r.strip().replace("-", "").replace("*", "").lstrip("0123456789. ") for r in recos_raw if r.strip()]
                    
                    if len(reco_part) > 1:
                        vis_text = reco_part[1].lower()
                        chart_type = "bar"
                        if "line" in vis_text:
                            chart_type = "line"
                        elif "pie" in vis_text:
                            chart_type = "pie"
                        
                        # Find column names from keys in results
                        keys = list(results[0].keys()) if results else []
                        x_col = keys[0] if len(keys) > 0 else "x"
                        y_col = keys[1] if len(keys) > 1 else (keys[0] if keys else "y")
                        suggested_visualizations.append({"chart_type": chart_type, "x_axis": x_col, "y_axis": y_col})
            except Exception as e:
                print(f"Gemini Explanation failed: {str(e)}")

        # Fallback to Heuristics if explanation was not filled
        if not explanation:
            if heuristics:
                explanation = heuristics["explanation"]
                vis_type = heuristics["visual"]["type"]
                x_col = heuristics["visual"]["x"]
                y_col = heuristics["visual"]["y"]
            else:
                explanation = "Analyzed transaction tables to extract relevant fields matching search tokens."
                vis_type = "bar"
                keys = list(results[0].keys()) if results else []
                x_col = keys[0] if len(keys) > 0 else "x"
                y_col = keys[1] if len(keys) > 1 else "y"
                
            recommendations = [
                "Optimize operational flow in categories showing high volume variations.",
                "Review marketing expenditures against low conversion regions.",
                "Increase stock buffers on highly demanded SKUs identified in the queries."
            ]
            suggested_visualizations.append({"chart_type": vis_type, "x_axis": x_col, "y_axis": y_col})

        return {
            "sql": generated_sql,
            "explanation": explanation,
            "results": results,
            "recommendations": recommendations,
            "suggested_visualizations": suggested_visualizations
        }

text_to_sql_service = TextToSQLService()
