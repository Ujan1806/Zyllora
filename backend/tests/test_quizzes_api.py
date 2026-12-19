import io
import uuid
import jwt
import pytest
import pymupdf
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient

from app.main import app
from app.config import settings
from app.schemas.quiz import GeneratedMCQ, GeneratedQuizPayload
from app.services.quiz_service import quiz_service
from app.services.document_db import document_db
from app.services.usage_service import rate_limiter

client = TestClient(app)
TEST_SECRET = "test-secret-key-32-bytes-long-123456"


def get_auth_headers(user_id: str, email: str = "student@university.edu") -> dict:
    payload = {
        "sub": user_id,
        "email": email,
        "role": "authenticated",
        "aud": "authenticated",
    }
    token = jwt.encode(payload, TEST_SECRET, algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def upload_test_document(user_id: str, title: str, pages_text: list[str]) -> str:
    doc = pymupdf.open()
    for txt in pages_text:
        page = doc.new_page()
        page.insert_text((50, 72), txt)
    pdf_bytes = doc.tobytes()
    doc.close()

    headers = get_auth_headers(user_id)
    stream = io.BytesIO(pdf_bytes)
    stream.name = f"{title}.pdf"

    res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": (f"{title}.pdf", stream, "application/pdf")},
    )
    assert res.status_code == 202
    return res.json()["id"]


@pytest.fixture(autouse=True)
def setup_test_settings():
    rate_limiter.reset()
    original_secret = settings.SUPABASE_JWT_SECRET
    original_provider = settings.AI_PROVIDER
    original_docs = settings.FREE_MAX_DOCUMENTS
    original_quizzes = settings.FREE_MAX_MONTHLY_QUIZZES
    settings.SUPABASE_JWT_SECRET = TEST_SECRET
    settings.AI_PROVIDER = "mock"
    settings.FREE_MAX_DOCUMENTS = 50
    settings.FREE_MAX_MONTHLY_QUIZZES = 50
    yield
    rate_limiter.reset()
    settings.SUPABASE_JWT_SECRET = original_secret
    settings.AI_PROVIDER = original_provider
    settings.FREE_MAX_DOCUMENTS = original_docs
    settings.FREE_MAX_MONTHLY_QUIZZES = original_quizzes


def test_quiz_endpoints_require_auth():
    """All quiz endpoints must return 401 when unauthenticated."""
    assert client.get("/api/v1/quizzes").status_code == 401
    assert client.post("/api/v1/quizzes/generate", json={"document_id": "none"}).status_code == 401
    assert client.get("/api/v1/quizzes/fake-id").status_code == 401
    assert client.post("/api/v1/quizzes/fake-id/submit", json={"answers": {}}).status_code == 401
    assert client.get("/api/v1/quizzes/fake-id/results").status_code == 401
    assert client.delete("/api/v1/quizzes/fake-id").status_code == 401


def test_quiz_generation_and_no_answer_leak_before_submit():
    """
    Generates a 5-question MCQ quiz from a processed document and verifies:
    - All 5 questions have 4 options
    - Correct answers and explanations are strictly withheld prior to submission
    """
    user_id = "user-quiz-gen"
    headers = get_auth_headers(user_id)
    doc_id = upload_test_document(
        user_id,
        "cell_biology",
        [
            "Mitochondria are organelles responsible for ATP synthesis via oxidative phosphorylation.",
            "Cellular respiration converts biochemical energy from nutrients into adenosine triphosphate.",
        ],
    )

    res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={
            "document_id": doc_id,
            "num_questions": 5,
            "difficulty": "medium",
            "question_type": "mcq",
            "scope": "entire_document",
        },
    )
    assert res.status_code == 201, res.text
    quiz = res.json()
    assert quiz["num_questions"] == 5
    assert quiz["difficulty"] == "medium"
    assert len(quiz["questions"]) == 5

    for q in quiz["questions"]:
        assert len(q["options"]) == 4
        assert "correct_option_index" not in q
        assert "explanation" not in q

    # GET /quizzes/{id} must also withhold answers
    get_res = client.get(f"/api/v1/quizzes/{quiz['id']}", headers=headers)
    assert get_res.status_code == 200
    for q in get_res.json()["questions"]:
        assert "correct_option_index" not in q
        assert "explanation" not in q


def test_quiz_generation_rejects_unprocessed_document():
    """Quiz generation must fail cleanly if the document is still processing or failed."""
    user_id = "user-quiz-unready"
    headers = get_auth_headers(user_id)
    doc_id = upload_test_document(user_id, "draft_notes", ["Pending processing document content."])

    # Simulate document currently in processing state
    document_db.update_status(doc_id, "processing")

    res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={"document_id": doc_id, "num_questions": 5, "difficulty": "easy"},
    )
    assert res.status_code == 400
    assert res.json()["error_code"] == "DOCUMENT_NOT_READY"


def test_quiz_quality_control_rejects_invalid_duplicates_and_missing_citations():
    """
    Tests QC pipeline directly and via endpoint:
    - Rejects duplicate questions
    - Rejects duplicate answer options
    - Rejects out-of-bounds / missing source_page citations
    - Rejects missing source_excerpt
    - Rejects ungrounded questions
    """
    source_chunks = [
        {
            "id": "chunk-1",
            "page_start": 1,
            "page_end": 1,
            "content": "Newton's Second Law states that net force equals mass multiplied by acceleration (F = ma).",
        }
    ]

    valid_q = GeneratedMCQ(
        question_text="What relationship does Newton's Second Law establish between force, mass, and acceleration?",
        options=["F = ma", "F = m / a", "F = a / m", "F = m + a"],
        correct_option_index=0,
        explanation="Page 1 explicitly states that net force equals mass multiplied by acceleration.",
        difficulty="easy",
        source_page=1,
        source_excerpt="net force equals mass multiplied by acceleration (F = ma)",
    )
    duplicate_q = GeneratedMCQ(
        question_text="What relationship does Newton's Second Law establish between force, mass, and acceleration?",
        options=["F = ma", "F = m / a", "F = a / m", "F = m + a"],
        correct_option_index=0,
        explanation="Duplicate question that should be rejected by QC.",
        difficulty="easy",
        source_page=1,
        source_excerpt="net force equals mass multiplied by acceleration",
    )
    dup_options_q = GeneratedMCQ(
        question_text="Which formula defines linear momentum in classical physics according to Page 1?",
        options=["F = ma", "F = ma", "E = mc^2", "P = IV"],
        correct_option_index=0,
        explanation="Duplicate options make this MCQ invalid.",
        difficulty="easy",
        source_page=1,
        source_excerpt="force equals mass multiplied by acceleration",
    )
    bad_page_q = GeneratedMCQ(
        question_text="What happens to acceleration if mass doubles at constant force?",
        options=["Halves", "Doubles", "Quadruples", "Remains unchanged"],
        correct_option_index=0,
        explanation="Acceleration is inversely proportional to mass when force is constant.",
        difficulty="medium",
        source_page=99,  # Exceeds document page count
        source_excerpt="force equals mass multiplied by acceleration",
    )
    missing_excerpt_q = GeneratedMCQ(
        question_text="Which SI quantity relates directly to mass times acceleration on Page 1?",
        options=["Net Force", "Entropy", "Voltage", "Wavelength"],
        correct_option_index=0,
        explanation="Net force equals mass times acceleration.",
        difficulty="easy",
        source_page=1,
        source_excerpt="",  # Missing excerpt
    )

    accepted, rejections = quiz_service.validate_and_filter_questions(
        raw_questions=[valid_q, duplicate_q, dup_options_q, bad_page_q, missing_excerpt_q],
        source_chunks=source_chunks,
        max_page_count=1,
        target_count=5,
    )

    assert len(accepted) == 1
    assert accepted[0]["question_text"] == valid_q.question_text
    assert len(rejections) == 4

    # Also test endpoint failure when AI returns only invalid questions
    user_id = "user-quiz-invalid-ai"
    headers = get_auth_headers(user_id)
    doc_id = upload_test_document(user_id, "physics_laws", [source_chunks[0]["content"]])

    mock_llm = AsyncMock()
    mock_llm.generate_structured.return_value = GeneratedQuizPayload(
        title="Broken Quiz",
        questions=[bad_page_q, missing_excerpt_q],
    )
    with patch("app.services.quiz_service.get_llm_provider", return_value=mock_llm):
        err_res = client.post(
            "/api/v1/quizzes/generate",
            headers=headers,
            json={"document_id": doc_id, "num_questions": 5, "difficulty": "easy"},
        )
        assert err_res.status_code == 422
        assert err_res.json()["error_code"] == "QUIZ_QUALITY_CHECK_FAILED"


def test_quiz_topic_extraction_and_topic_scope():
    """Tests lightweight topic extraction and topic-scoped quiz generation + invalid topic guard."""
    user_id = "user-quiz-topics"
    headers = get_auth_headers(user_id)
    doc_id = upload_test_document(
        user_id,
        "algorithms",
        [
            "Binary Search Trees\nA binary search tree maintains sorted keys allowing O(log n) lookup on average.",
            "Dynamic Programming\nMemoization avoids recomputing overlapping subproblems in exponential recursion.",
        ],
    )

    topics_res = client.get(f"/api/v1/quizzes/topics/{doc_id}", headers=headers)
    assert topics_res.status_code == 200
    assert len(topics_res.json()["topics"]) > 0

    # Valid topic
    gen_res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={
            "document_id": doc_id,
            "num_questions": 5,
            "difficulty": "hard",
            "scope": "topic",
            "topic": "Binary Search Trees",
        },
    )
    assert gen_res.status_code == 201
    assert gen_res.json()["scope"] == "topic"
    assert gen_res.json()["topic"] == "Binary Search Trees"

    # Unrelated topic not in document
    bad_topic_res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={
            "document_id": doc_id,
            "num_questions": 5,
            "difficulty": "easy",
            "scope": "topic",
            "topic": "Ancient Mesopotamian Pottery",
        },
    )
    assert bad_topic_res.status_code == 400
    assert bad_topic_res.json()["error_code"] == "TOPIC_NOT_FOUND_IN_DOCUMENT"


def test_quiz_server_side_grading_retakes_and_history():
    """
    Tests end-to-end grading, repeated submissions (retakes), and quiz history:
    1. Submit partial answers and verify server computes exact score & reveals explanations + pages
    2. Re-submit (retake) with different answers
    3. Verify GET /quizzes and GET /quizzes/{id}/results reflect both attempts cleanly
    """
    user_id = "user-quiz-grading"
    headers = get_auth_headers(user_id)
    doc_id = upload_test_document(
        user_id,
        "operating_systems",
        [
            "Virtual memory maps virtual addresses used by a program into physical addresses in RAM.",
            "A semaphore is a synchronization primitive used to control access to shared resources.",
        ],
    )

    gen_res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={"document_id": doc_id, "num_questions": 5, "difficulty": "medium"},
    )
    assert gen_res.status_code == 201
    quiz = gen_res.json()
    quiz_id = quiz["id"]

    # Fetch stored ground truth inside backend DB only for test assertions
    stored_quiz = document_db.get_quiz(quiz_id, user_id)
    correct_map = {q["id"]: q["correct_option_index"] for q in stored_quiz["questions"]}

    # Attempt 1: Answer 3 correctly, 1 wrong, 1 unanswered -> expect 3/5 (60%)
    first_answers = {}
    q_ids = [q["id"] for q in quiz["questions"]]
    for i, qid in enumerate(q_ids):
        if i < 3:
            first_answers[qid] = correct_map[qid]
        elif i == 3:
            first_answers[qid] = (correct_map[qid] + 1) % 4
        # i == 4 left unanswered

    sub1 = client.post(
        f"/api/v1/quizzes/{quiz_id}/submit",
        headers=headers,
        json={"answers": first_answers, "time_spent_seconds": 95},
    )
    assert sub1.status_code == 200
    r1 = sub1.json()
    assert r1["score"] == 3
    assert r1["max_score"] == 5
    assert r1["percentage"] == 60.0
    assert r1["correct_count"] == 3
    assert r1["incorrect_count"] == 2
    assert r1["unanswered_count"] == 1
    assert all(q["explanation"] for q in r1["questions"])
    assert all(q["source_page"] is not None for q in r1["questions"])

    # Attempt 2 (Retake): Answer all 5 correctly -> expect 5/5 (100%)
    sub2 = client.post(
        f"/api/v1/quizzes/{quiz_id}/submit",
        headers=headers,
        json={"answers": correct_map, "time_spent_seconds": 60},
    )
    assert sub2.status_code == 200
    r2 = sub2.json()
    assert r2["score"] == 5
    assert r2["percentage"] == 100.0

    # Verify history endpoint & results reopening
    hist_res = client.get("/api/v1/quizzes", headers=headers)
    assert hist_res.status_code == 200
    matched = next(item for item in hist_res.json() if item["id"] == quiz_id)
    assert matched["attempt_count"] == 2
    assert matched["latest_score"] == 5
    assert matched["latest_percentage"] == 100.0

    results_res = client.get(f"/api/v1/quizzes/{quiz_id}/results", headers=headers)
    assert results_res.status_code == 200
    rdata = results_res.json()
    assert len(rdata["attempts"]) == 2
    assert rdata["latest_result"]["score"] == 5

    # Reopen Attempt 1 specifically by attempt_id
    reopen_r1 = client.get(
        f"/api/v1/quizzes/{quiz_id}/results?attempt_id={r1['attempt_id']}",
        headers=headers,
    )
    assert reopen_r1.status_code == 200
    assert reopen_r1.json()["latest_result"]["score"] == 3


def test_cross_user_quiz_isolation():
    """
    SECURITY TEST:
    Bob must never access, generate from, submit to, view results of, or delete Alice's quizzes.
    """
    headers_alice = get_auth_headers("user-alice-quiz")
    headers_bob = get_auth_headers("user-bob-quiz")

    doc_id = upload_test_document("user-alice-quiz", "alice_biology", ["DNA replication uses DNA polymerase."])
    alice_quiz_res = client.post(
        "/api/v1/quizzes/generate",
        headers=headers_alice,
        json={"document_id": doc_id, "num_questions": 5, "difficulty": "easy"},
    )
    assert alice_quiz_res.status_code == 201
    quiz_id = alice_quiz_res.json()["id"]

    # Bob tries to generate a quiz from Alice's document -> 404
    assert (
        client.post(
            "/api/v1/quizzes/generate",
            headers=headers_bob,
            json={"document_id": doc_id, "num_questions": 5},
        ).status_code
        == 404
    )

    # Bob tries to view, submit, see results, or delete Alice's quiz -> 404
    assert client.get(f"/api/v1/quizzes/{quiz_id}", headers=headers_bob).status_code == 404
    assert client.post(f"/api/v1/quizzes/{quiz_id}/submit", headers=headers_bob, json={"answers": {}}).status_code == 404
    assert client.get(f"/api/v1/quizzes/{quiz_id}/results", headers=headers_bob).status_code == 404
    assert client.delete(f"/api/v1/quizzes/{quiz_id}", headers=headers_bob).status_code == 404

    # Bob's quiz history must not contain Alice's quiz
    bob_list = client.get("/api/v1/quizzes", headers=headers_bob).json()
    assert not any(q["id"] == quiz_id for q in bob_list)
