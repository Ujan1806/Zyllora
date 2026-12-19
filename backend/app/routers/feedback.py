import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, status

from app.dependencies.auth import get_current_user, get_optional_user
from app.schemas.auth import AuthenticatedUser
from app.schemas.beta import (
    CreateFeedbackRequest,
    FeedbackResponse,
    BetaAnalyticsEventRequest,
)
from app.services.document_db import document_db
from app.services.usage_service import rate_limiter

router = APIRouter(prefix="/feedback", tags=["Beta Feedback & Analytics"])


@router.post(
    "",
    response_model=FeedbackResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit Beta Feedback or Bug Report",
    description="Captures student feedback, bug reports, or AI quality issues for beta review.",
)
async def submit_feedback(
    request: CreateFeedbackRequest,
    current_user: Optional[AuthenticatedUser] = Depends(get_optional_user),
) -> FeedbackResponse:
    user_id = current_user.id if current_user else None
    rate_limiter.check(f"feedback:{user_id or 'anon'}", limit=10)
    saved = document_db.save_feedback_report(
        report_id=str(uuid.uuid4()),
        user_id=user_id,
        category=request.category,
        subject=request.subject.strip(),
        message=request.message.strip(),
        page_context=request.page_context,
    )
    return FeedbackResponse(**saved)


@router.get(
    "/me",
    response_model=List[FeedbackResponse],
    summary="List My Submitted Feedback",
    description="Returns feedback and bug reports submitted by the authenticated user.",
)
async def list_my_feedback(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> List[FeedbackResponse]:
    items = document_db.list_feedback_reports(current_user.id)
    return [FeedbackResponse(**i) for i in items]


@router.post(
    "/analytics",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Record Beta Product Analytics Event",
    description="Records lightweight privacy-safe feature interaction events (no PDF contents).",
)
async def track_analytics_event(
    request: BetaAnalyticsEventRequest,
    current_user: Optional[AuthenticatedUser] = Depends(get_optional_user),
):
    user_id = current_user.id if current_user else None
    document_db.record_beta_event(
        event_id=str(uuid.uuid4()),
        user_id=user_id,
        event_name=request.event_name.strip(),
        metadata=request.metadata,
    )
    return {"recorded": True}
