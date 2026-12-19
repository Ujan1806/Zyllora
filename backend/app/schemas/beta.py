from datetime import datetime
from typing import Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


class QuotaMetric(BaseModel):
    used: int
    limit: int
    monthly_uploads: Optional[int] = None


class UserUsageResponse(BaseModel):
    plan: str = "free_beta"
    documents: QuotaMetric
    messages: QuotaMetric
    quizzes: QuotaMetric
    max_pages_per_doc: int
    max_file_size_mb: int


class UsageResourceSummaryResponse(BaseModel):
    scope: str
    breakdown: Dict[str, Dict[str, Any]]
    total_estimated_tokens: int
    highest_token_consumer: str


class CreateFeedbackRequest(BaseModel):
    category: Literal["feedback", "bug_report", "feature_request", "ai_quality"] = "feedback"
    subject: str = Field(..., min_length=3, max_length=150)
    message: str = Field(..., min_length=5, max_length=2500)
    page_context: Optional[str] = Field(default=None, max_length=120)


class FeedbackResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    category: str
    subject: str
    message: str
    page_context: Optional[str] = None
    status: str
    created_at: datetime


class BetaAnalyticsEventRequest(BaseModel):
    event_name: str = Field(..., min_length=2, max_length=80)
    metadata: Dict[str, Any] = Field(default_factory=dict)
