from typing import Optional, Dict, Any, Literal
from pydantic import BaseModel, Field


class AuthenticatedUser(BaseModel):
    """
    Authenticated user model derived exclusively from verified Supabase JWT claims.
    Never populated from unverified user request bodies.
    """
    id: str = Field(description="Unique Supabase user UUID (from 'sub' claim)")
    email: Optional[str] = Field(default=None, description="User email address")
    role: str = Field(default="authenticated", description="User role in Supabase")
    app_metadata: Dict[str, Any] = Field(default_factory=dict)
    user_metadata: Dict[str, Any] = Field(default_factory=dict)


class UserProfileResponse(BaseModel):
    id: str
    email: Optional[str] = None
    full_name: Optional[str] = None
    field_of_study: Optional[str] = None
    explanation_level: str = "intermediate"
    preferred_mode: str = "detailed"
    learning_goal: str = "understanding"
    onboarding_completed: bool = False


class UpdatePreferencesRequest(BaseModel):
    """Payload for updating student learning preferences and profile metadata."""
    full_name: Optional[str] = Field(default=None, max_length=100)
    field_of_study: Optional[str] = Field(default=None, max_length=150)
    explanation_level: Optional[Literal["beginner", "intermediate", "advanced"]] = None
    preferred_mode: Optional[Literal["beginner", "detailed", "step_by_step", "example_based", "socratic", "exam_prep"]] = None
    learning_goal: Optional[Literal["understanding", "exam_prep", "problem_solving", "revision"]] = None
    onboarding_completed: Optional[bool] = None
