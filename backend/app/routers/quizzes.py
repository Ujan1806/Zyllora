from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Path, status

from app.dependencies.auth import get_current_user
from app.schemas.auth import AuthenticatedUser
from app.schemas.quiz import (
    GenerateQuizRequest,
    QuizSummaryResponse,
    QuizDetailResponse,
    SubmitQuizRequest,
    QuizAttemptResultResponse,
    QuizResultsResponse,
    DocumentTopicsResponse,
)
from app.services.quiz_service import quiz_service

router = APIRouter(prefix="/quizzes", tags=["Quizzes & Assessment"])


@router.get(
    "/topics/{document_id}",
    response_model=DocumentTopicsResponse,
    summary="Extract Candidate Study Topics",
    description="Extracts candidate study topics from a processed document to assist topic-scoped quiz creation.",
)
async def get_document_topics(
    document_id: str = Path(..., description="UUID of the uploaded document"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> DocumentTopicsResponse:
    return await quiz_service.extract_document_topics(document_id=document_id, user_id=current_user.id)


@router.post(
    "/generate",
    response_model=QuizDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate MCQ Quiz from Document",
    description="Generates a quality-controlled MCQ assessment strictly grounded in a processed PDF document.",
)
async def generate_quiz(
    request: GenerateQuizRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizDetailResponse:
    return await quiz_service.generate_quiz(user_id=current_user.id, request=request)


@router.get(
    "",
    response_model=List[QuizSummaryResponse],
    summary="List Quiz History",
    description="Lists all generated quizzes and latest attempt scores owned by the authenticated student.",
)
async def list_quizzes(
    document_id: Optional[str] = Query(None, description="Optional document ID filter"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> List[QuizSummaryResponse]:
    return quiz_service.list_quizzes(user_id=current_user.id, document_id=document_id)


@router.get(
    "/{quiz_id}",
    response_model=QuizDetailResponse,
    summary="Get Quiz Questions",
    description="Retrieves quiz metadata and questions without revealing correct answers or explanations before submission.",
)
async def get_quiz(
    quiz_id: str = Path(..., description="UUID of the quiz"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizDetailResponse:
    return quiz_service.get_quiz(quiz_id=quiz_id, user_id=current_user.id)


@router.post(
    "/{quiz_id}/submit",
    response_model=QuizAttemptResultResponse,
    summary="Submit Quiz Answers",
    description="Grades submitted MCQ answers strictly server-side and stores the completed assessment attempt.",
)
async def submit_quiz(
    request: SubmitQuizRequest,
    quiz_id: str = Path(..., description="UUID of the quiz"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizAttemptResultResponse:
    return quiz_service.submit_quiz(quiz_id=quiz_id, user_id=current_user.id, request=request)


@router.get(
    "/{quiz_id}/results",
    response_model=QuizResultsResponse,
    summary="Get Graded Quiz Results",
    description="Retrieves completed quiz results, per-question explanations, source pages, and attempt history.",
)
async def get_quiz_results(
    quiz_id: str = Path(..., description="UUID of the quiz"),
    attempt_id: Optional[str] = Query(None, description="Specific historical attempt ID"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> QuizResultsResponse:
    return quiz_service.get_quiz_results(
        quiz_id=quiz_id,
        user_id=current_user.id,
        attempt_id=attempt_id,
    )


@router.delete(
    "/{quiz_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete Quiz",
    description="Deletes a generated quiz and its associated questions and attempts.",
)
async def delete_quiz(
    quiz_id: str = Path(..., description="UUID of the quiz"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    quiz_service.delete_quiz(quiz_id=quiz_id, user_id=current_user.id)
    return {"success": True, "quiz_id": quiz_id, "message": "Quiz deleted successfully."}
