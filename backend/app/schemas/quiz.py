from datetime import datetime
from typing import Optional, List, Dict, Any, Literal
from pydantic import BaseModel, Field, field_validator

QuizDifficulty = Literal["easy", "medium", "hard"]
QuizQuestionType = Literal["mcq"]
QuizScope = Literal["entire_document", "topic"]


class GeneratedMCQ(BaseModel):
    """Structured single multiple-choice question produced by an LLM provider."""
    question_text: str = Field(..., min_length=8, description="Clear, unambiguous question text")
    options: List[str] = Field(..., min_length=4, max_length=4, description="Exactly four distinct answer choices")
    correct_option_index: int = Field(..., ge=0, le=3, description="0-based index of the single correct option")
    explanation: str = Field(..., min_length=10, description="Pedagogical explanation why the answer is right and distractors are wrong")
    difficulty: QuizDifficulty = Field(default="medium")
    source_page: int = Field(..., ge=1, description="1-indexed PDF page supporting this question")
    source_excerpt: str = Field(default="", description="Brief verbatim or supporting excerpt from the source page")
    source_chunk_id: Optional[str] = Field(default=None, description="ID of the retrieved chunk backing this question")


class GeneratedQuizPayload(BaseModel):
    """Structured quiz payload requested from AI providers."""
    title: Optional[str] = Field(default=None, description="Concise quiz title summarizing the tested concepts")
    questions: List[GeneratedMCQ] = Field(default_factory=list)


class GenerateQuizRequest(BaseModel):
    document_id: str = Field(..., description="UUID of a processed (ready) document")
    num_questions: Literal[5, 10, 15] = Field(default=5, description="Target number of MCQs (5, 10, or 15)")
    difficulty: QuizDifficulty = Field(default="medium")
    question_type: QuizQuestionType = Field(default="mcq")
    scope: QuizScope = Field(default="entire_document")
    topic: Optional[str] = Field(default=None, max_length=200, description="Target topic when scope is 'topic'")

    @field_validator("topic")
    @classmethod
    def clean_topic(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        stripped = v.strip()
        return stripped if stripped else None


class QuizQuestionPublic(BaseModel):
    """Public question schema returned BEFORE submission. Never exposes answers or explanations."""
    id: str
    quiz_id: str
    question_index: int
    question_text: str
    options: List[str]
    difficulty: str


class QuizQuestionGraded(BaseModel):
    """Detailed graded question feedback returned ONLY AFTER server-side grading."""
    id: str
    question_index: int
    question_text: str
    options: List[str]
    selected_option_index: Optional[int] = None
    correct_option_index: int
    is_correct: bool
    explanation: str
    difficulty: str
    source_page: Optional[int] = None
    source_excerpt: Optional[str] = None


class QuizSummaryResponse(BaseModel):
    id: str
    document_id: str
    document_title: str
    title: str
    difficulty: str
    question_type: str
    scope: str
    topic: Optional[str] = None
    num_questions: int
    status: str
    created_at: datetime
    attempt_count: int = 0
    latest_attempt_id: Optional[str] = None
    latest_score: Optional[int] = None
    latest_max_score: Optional[int] = None
    latest_percentage: Optional[float] = None
    last_attempted_at: Optional[datetime] = None


class QuizDetailResponse(BaseModel):
    id: str
    document_id: str
    document_title: str
    title: str
    difficulty: str
    question_type: str
    scope: str
    topic: Optional[str] = None
    num_questions: int
    status: str
    created_at: datetime
    disclaimer: str
    questions: List[QuizQuestionPublic]


class SubmitQuizRequest(BaseModel):
    answers: Dict[str, Optional[int]] = Field(
        default_factory=dict,
        description="Mapping of question_id -> selected option index (0-3) or null",
    )
    time_spent_seconds: int = Field(default=0, ge=0, le=86400)

    @field_validator("answers")
    @classmethod
    def validate_option_bounds(cls, v: Dict[str, Optional[int]]) -> Dict[str, Optional[int]]:
        for q_id, opt_idx in v.items():
            if opt_idx is not None and (opt_idx < 0 or opt_idx > 3):
                raise ValueError(f"Invalid option index {opt_idx} for question {q_id}. Must be 0-3.")
        return v


class QuizAttemptSummary(BaseModel):
    id: str
    quiz_id: str
    score: int
    max_score: int
    percentage: float
    correct_count: int
    incorrect_count: int
    time_spent_seconds: int
    completed_at: datetime


class QuizAttemptResultResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    document_id: str
    document_title: str
    quiz_title: str
    difficulty: str
    score: int
    max_score: int
    percentage: float
    correct_count: int
    incorrect_count: int
    unanswered_count: int
    time_spent_seconds: int
    completed_at: datetime
    disclaimer: str
    questions: List[QuizQuestionGraded]


class QuizResultsResponse(BaseModel):
    quiz: QuizSummaryResponse
    latest_result: Optional[QuizAttemptResultResponse] = None
    attempts: List[QuizAttemptSummary] = Field(default_factory=list)


class DocumentTopicsResponse(BaseModel):
    document_id: str
    topics: List[str]
