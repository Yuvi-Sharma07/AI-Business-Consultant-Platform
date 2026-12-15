from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# Token Schemas
class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None
    exp: Optional[int] = None

# User Schemas
class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6)
    name: str
    role: Optional[str] = "Viewer"  # Admin, Business Analyst, Manager, Viewer

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    email: EmailStr
    name: str
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None

# Dataset Schemas
class DatasetCreate(BaseModel):
    name: str
    filename: str

class DatasetOut(BaseModel):
    id: int
    user_id: int
    name: str
    filename: str
    storage_path: str
    dynamic_table_name: str
    schema_definition: Optional[Dict[str, Any]] = None
    cleaning_report: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Chart Schemas
class ChartCreate(BaseModel):
    title: str
    chart_type: str
    configuration: Dict[str, Any]

class ChartOut(BaseModel):
    id: int
    dataset_id: int
    title: str
    chart_type: str
    configuration: Dict[str, Any]
    created_at: datetime

    class Config:
        from_attributes = True

# Report Schemas
class ReportOut(BaseModel):
    id: int
    dataset_id: int
    user_id: int
    title: str
    summary: Optional[str] = None
    insights: Optional[List[Any]] = None
    recommendations: Optional[List[Any]] = None
    pdf_path: Optional[str] = None
    pptx_path: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ReportTaskOut(BaseModel):
    task_id: str
    status: str  # PENDING, STARTED, RETRY, SUCCESS or FAILURE
    report_id: Optional[int] = None
    error: Optional[str] = None

# Audit Log Schemas
class AuditLogOut(BaseModel):
    id: int
    user_id: int
    action: str
    target_table: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Notification Schemas
class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

# Analytics Request/Response DTOs
class QueryRequest(BaseModel):
    question: str

class QueryResponse(BaseModel):
    sql: str
    explanation: str
    results: List[Dict[str, Any]]
    recommendations: List[str]
    suggested_visualizations: List[Dict[str, Any]]

class ForecastRequest(BaseModel):
    target_column: str
    date_column: str
    periods: int = 12  # Number of periods to predict (e.g. days or months)

class ForecastPoint(BaseModel):
    date: str
    historical: Optional[float] = None
    forecast: Optional[float] = None
    lower_bound: Optional[float] = None
    upper_bound: Optional[float] = None

class ForecastResponse(BaseModel):
    forecasts: List[ForecastPoint]
    metrics: Dict[str, Any]
    insights: List[str]

class SimulationRequest(BaseModel):
    modifiers: Dict[str, float]  # E.g., {"price": -10.0, "marketing": 20.0}
    target_column: str
    date_column: str

class SimulationResponse(BaseModel):
    original_sum: float
    simulated_sum: float
    percentage_change: float
    original_series: List[Dict[str, Any]]
    simulated_series: List[Dict[str, Any]]
    insights: List[str]
