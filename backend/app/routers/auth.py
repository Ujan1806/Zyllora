from fastapi import APIRouter, Depends
from app.dependencies.auth import get_current_user
from app.schemas.auth import AuthenticatedUser, UserProfileResponse, UpdatePreferencesRequest
from app.services.document_db import document_db

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get(
    "/me",
    response_model=UserProfileResponse,
    summary="Get Current User Profile",
    description="Validates the client's Supabase JWT token and extracts verified identity.",
)
async def get_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> UserProfileResponse:
    """
    Derives the authenticated user strictly from the verified JWT.
    Does not trust any user ID sent in request bodies.
    """
    user_meta = current_user.user_metadata or {}
    full_name = user_meta.get("full_name") or user_meta.get("name")
    profile = document_db.get_or_create_profile(
        user_id=current_user.id,
        email=current_user.email,
        full_name=full_name,
        field_of_study=user_meta.get("field_of_study"),
        explanation_level=user_meta.get("explanation_level"),
        preferred_mode=user_meta.get("preferred_mode"),
        learning_goal=user_meta.get("learning_goal"),
        onboarding_completed=user_meta.get("onboarding_completed"),
    )

    return UserProfileResponse(
        id=current_user.id,
        email=profile.get("email") or current_user.email,
        full_name=profile.get("full_name") or full_name,
        field_of_study=profile.get("field_of_study") or user_meta.get("field_of_study"),
        explanation_level=profile.get("explanation_level", "intermediate"),
        preferred_mode=profile.get("preferred_mode", "detailed"),
        learning_goal=profile.get("learning_goal", "understanding"),
        onboarding_completed=bool(profile.get("onboarding_completed", False)),
    )


@router.patch(
    "/preferences",
    response_model=UserProfileResponse,
    summary="Update Student Learning Preferences",
    description="Updates explanation difficulty, preferred tutor mode, learning goals, and field of study.",
)
async def update_preferences(
    request: UpdatePreferencesRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> UserProfileResponse:
    """Updates student preferences with persistent storage."""
    updates = request.model_dump(exclude_unset=True)
    profile = document_db.update_profile(user_id=current_user.id, updates=updates)

    return UserProfileResponse(
        id=current_user.id,
        email=profile.get("email") or current_user.email,
        full_name=profile.get("full_name"),
        field_of_study=profile.get("field_of_study"),
        explanation_level=profile.get("explanation_level", "intermediate"),
        preferred_mode=profile.get("preferred_mode", "detailed"),
        learning_goal=profile.get("learning_goal", "understanding"),
        onboarding_completed=bool(profile.get("onboarding_completed", False)),
    )
