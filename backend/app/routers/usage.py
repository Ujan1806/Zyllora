from fastapi import APIRouter, Depends
from app.dependencies.auth import get_current_user
from app.schemas.auth import AuthenticatedUser
from app.schemas.beta import UserUsageResponse, UsageResourceSummaryResponse
from app.services.usage_service import usage_service

router = APIRouter(prefix="/usage", tags=["Usage & Cost Control"])


@router.get(
    "/me",
    response_model=UserUsageResponse,
    summary="Get Current User Quota Status",
    description="Returns current month usage counts and free-plan limits for the authenticated student.",
)
async def get_my_usage(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> UserUsageResponse:
    data = usage_service.get_user_quota_status(current_user.id)
    return UserUsageResponse(**data)


@router.get(
    "/summary",
    response_model=UsageResourceSummaryResponse,
    summary="Internal Resource Consumption Summary",
    description="Shows token estimates and request volume per feature for cost analysis.",
)
async def get_usage_summary(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> UsageResourceSummaryResponse:
    summary = usage_service.get_internal_resource_summary(user_id=current_user.id)
    return UsageResourceSummaryResponse(**summary)
