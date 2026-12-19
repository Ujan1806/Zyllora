import time
import uuid
from collections import defaultdict, deque
from typing import Dict, Any, Optional
from fastapi import HTTPException, status

from app.config import settings
from app.services.document_db import document_db
from app.utils.logger import logger


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter to protect AI and upload endpoints from abuse."""

    def __init__(self, max_requests: Optional[int] = None, window_seconds: int = 60):
        self.window_seconds = window_seconds
        self._default_max = max_requests
        self._buckets: Dict[str, deque] = defaultdict(deque)

    def check(self, key: str, limit: Optional[int] = None) -> None:
        max_req = limit or self._default_max or settings.RATE_LIMIT_REQUESTS_PER_MINUTE
        now = time.monotonic()
        bucket = self._buckets[key]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()

        if len(bucket) >= max_req:
            logger.warning(f"Rate limit exceeded for key={key} ({len(bucket)}/{max_req} reqs/min)")
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "RATE_LIMIT_EXCEEDED",
                    "message": "Too many requests in a short window. Please wait a moment before trying again.",
                },
            )
        bucket.append(now)

    def reset(self) -> None:
        self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()


class UsageService:
    """
    Enforces free-plan resource quotas, records usage_records for cost/token observability,
    and produces an internal resource consumption breakdown by feature.
    """

    @staticmethod
    def estimate_tokens(text: str) -> int:
        """Approximate token count (~4 characters per token) for cost telemetry."""
        if not text:
            return 0
        return max(1, len(text) // 4)

    def get_user_quota_status(self, user_id: str) -> Dict[str, Any]:
        counts = document_db.get_user_monthly_usage(user_id)
        active_docs = document_db.count_user_documents(user_id)

        return {
            "plan": "free_beta",
            "documents": {
                "used": active_docs,
                "limit": settings.FREE_MAX_DOCUMENTS,
                "monthly_uploads": counts.get("pdf_upload", 0),
            },
            "messages": {
                "used": counts.get("chat_message", 0),
                "limit": settings.FREE_MAX_MONTHLY_MESSAGES,
            },
            "quizzes": {
                "used": counts.get("quiz_generation", 0),
                "limit": settings.FREE_MAX_MONTHLY_QUIZZES,
            },
            "max_pages_per_doc": settings.MAX_PAGE_COUNT,
            "max_file_size_mb": settings.MAX_FILE_SIZE_MB,
        }

    def enforce_document_quota(self, user_id: str) -> None:
        rate_limiter.check(f"upload:{user_id}", limit=max(5, settings.RATE_LIMIT_REQUESTS_PER_MINUTE // 4))
        active_docs = document_db.count_user_documents(user_id)
        if active_docs >= settings.FREE_MAX_DOCUMENTS:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "DOCUMENT_QUOTA_EXCEEDED",
                    "message": (
                        f"Free Beta limit reached: maximum {settings.FREE_MAX_DOCUMENTS} active documents allowed. "
                        "Delete an older document to upload a new one."
                    ),
                },
            )

    def enforce_message_quota(self, user_id: str) -> None:
        rate_limiter.check(f"chat:{user_id}")
        counts = document_db.get_user_monthly_usage(user_id)
        used = counts.get("chat_message", 0)
        if used >= settings.FREE_MAX_MONTHLY_MESSAGES:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "MESSAGE_QUOTA_EXCEEDED",
                    "message": (
                        f"Monthly Free Beta message quota reached ({used}/{settings.FREE_MAX_MONTHLY_MESSAGES} tutor queries). "
                        "Quotas reset at the start of next month."
                    ),
                },
            )

    def enforce_quiz_quota(self, user_id: str) -> None:
        rate_limiter.check(f"quiz:{user_id}", limit=max(5, settings.RATE_LIMIT_REQUESTS_PER_MINUTE // 3))
        counts = document_db.get_user_monthly_usage(user_id)
        used = counts.get("quiz_generation", 0)
        if used >= settings.FREE_MAX_MONTHLY_QUIZZES:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "error_code": "QUIZ_QUOTA_EXCEEDED",
                    "message": (
                        f"Monthly Free Beta quiz generation limit reached ({used}/{settings.FREE_MAX_MONTHLY_QUIZZES} quizzes)."
                    ),
                },
            )

    def record_pdf_upload(self, user_id: str, document_id: str, file_size: int) -> None:
        document_db.record_usage(
            record_id=str(uuid.uuid4()),
            user_id=user_id,
            metric_type="pdf_upload",
            quantity=1,
            metadata={"document_id": document_id, "file_size_bytes": file_size},
        )

    def record_chat_message(
        self,
        user_id: str,
        document_id: str,
        mode: str,
        prompt_text: str,
        response_text: str,
    ) -> None:
        input_tokens = self.estimate_tokens(prompt_text)
        output_tokens = self.estimate_tokens(response_text)
        document_db.record_usage(
            record_id=str(uuid.uuid4()),
            user_id=user_id,
            metric_type="chat_message",
            quantity=1,
            metadata={
                "document_id": document_id,
                "mode": mode,
                "estimated_input_tokens": input_tokens,
                "estimated_output_tokens": output_tokens,
                "estimated_total_tokens": input_tokens + output_tokens,
            },
        )

    def record_quiz_generation(
        self,
        user_id: str,
        document_id: str,
        quiz_id: str,
        num_questions: int,
        prompt_text: str,
        output_char_count: int,
    ) -> None:
        input_tokens = self.estimate_tokens(prompt_text)
        output_tokens = max(1, output_char_count // 4)
        document_db.record_usage(
            record_id=str(uuid.uuid4()),
            user_id=user_id,
            metric_type="quiz_generation",
            quantity=1,
            metadata={
                "document_id": document_id,
                "quiz_id": quiz_id,
                "num_questions": num_questions,
                "estimated_input_tokens": input_tokens,
                "estimated_output_tokens": output_tokens,
                "estimated_total_tokens": input_tokens + output_tokens,
            },
        )

    def get_internal_resource_summary(self, user_id: Optional[str] = None) -> Dict[str, Any]:
        """Internal resource consumption summary showing which features consume the most resources."""
        return document_db.get_usage_resource_summary(user_id=user_id)


usage_service = UsageService()
