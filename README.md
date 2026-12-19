# Zyllora

> **Your study material. Your personal AI tutor.**

Zyllora is an AI-powered learning platform engineered for university students. Students upload academic PDFs (textbooks, lecture slides, research papers) and interact with an AI tutor that adapts to their learning pace, explains concepts with genuine page citations, and generates targeted revision quizzes.

---

## Technical Stack

- **Frontend:** React 18 + Vite, JavaScript, Tailwind CSS, Lucide React, React Router 6
- **Backend:** Python 3.12 + FastAPI, Pydantic v2, Uvicorn, PyJWT
- **Database & Auth:** Supabase PostgreSQL with Row Level Security (RLS), Supabase Auth
- **Vector Search:** `pgvector` with HNSW cosine index and semantic chunk retrieval
- **Storage:** Private Supabase Storage Bucket (`documents`) with RLS policy isolation
- **PDF Extraction:** PyMuPDF (fitz) with page-level boundary preservation
- **Chunking Engine:** Sentence/paragraph boundary chunking with overlap & page ranges
- **AI/RAG:** Provider-independent vector engine (Google Gemini 1.5 Flash / text-embedding-004, OpenAI/Groq compatible, and offline Mock provider)

---

## Project Structure

```
zyllora/
├── frontend/               # React + Vite web client
│   ├── src/
│   │   ├── components/     # Navbar, Sidebar, Footer, DocumentViewerModal, PdfViewer, ProtectedRoute
│   │   ├── pages/          # Landing, Login, Signup, ForgotPassword, Onboarding, Dashboard, Settings, TutorWorkspacePage, QuizzesPage, QuizSessionPage
│   │   ├── context/        # AuthContext (Supabase Auth & preview mode)
│   │   ├── hooks/          # useAuth
│   │   ├── services/       # Supabase client & FastAPI client (upload, list, status, page, delete, tutor chat, file download, sessions, quizzes)
│   │   └── index.css       # Tailwind directives & sleek theme styling
│   ├── .env.example        # Client environment variables
│   └── package.json
├── backend/                # FastAPI application
│   ├── app/
│   │   ├── dependencies/   # Supabase JWT token verification
│   │   ├── routers/        # Health check, Auth, Documents, Tutor, and Quizzes endpoints
│   │   ├── schemas/        # Pydantic v2 data models (tutor, document, quiz, health, auth)
│   │   ├── services/       # ai/, pdf_service, chunking_service, embedding_service, retrieval_service, prompt_service, tutor_service, quiz_service, storage_service, document_db
│   │   ├── config.py       # Pydantic Settings & configurable limits
│   │   └── main.py         # App entry point, CORS, error handling
│   ├── tests/              # Pytest automated test suite (37 unit & integration tests)
│   ├── .env.example        # Server environment variables
│   ├── requirements.txt
│   └── pytest.ini
├── database/
│   └── migrations/         # 001_initial_schema.sql .. 005_quizzes_and_assessments.sql
├── docs/                   # Architecture, Database, Windows Setup guides
├── .gitignore
└── README.md
```

---

## Quickstart (Windows PowerShell)

### 1. Launch FastAPI Backend
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest -v
uvicorn app.main:app --port 8000 --reload
```
API Documentation: [http://localhost:8000/docs](http://localhost:8000/docs)  
Health Check: [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health)  
Documents API: [http://localhost:8000/api/v1/documents](http://localhost:8000/api/v1/documents)  
AI Tutor API: [http://localhost:8000/api/v1/tutor/chat](http://localhost:8000/api/v1/tutor/chat)

### 2. Launch React Frontend
```powershell
cd frontend
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Development Milestones

### Week 1 — Project Foundation & UI Skeleton
- [x] Initial full-stack project structure established
- [x] Modern, minimal SaaS frontend with restrained indigo/violet accent
- [x] Landing Page, Login, Signup, Password Reset, Onboarding, Dashboard, Settings screens
- [x] Responsive layout (desktop, tablet, mobile) with drawer navigation
- [x] FastAPI backend with CORS, centralized error handling, and health check endpoint
- [x] Supabase JWT verification dependency (derives user identity server-side)
- [x] SQL database migration with 9 core tables and Row Level Security (RLS)
- [x] Windows PowerShell installation & run instructions

### Week 2 — PDF Upload and Document Processing
- [x] Polished drag-and-drop PDF upload UI with file size, progress bar, and status tracking
- [x] Configurable limits for file size (50MB), page count (200 pages), and processing timeouts
- [x] Document REST APIs: `upload`, `list`, `get`, `status`, `delete`, `pages/{page_number}`, `retry`
- [x] PyMuPDF extraction engine preserving 1-indexed page boundaries & metadata
- [x] Scanned / image-only PDF detection alerting students that OCR is required
- [x] Text chunking engine (500-800 words, ~80 word overlap, sentence/paragraph boundary aware)
- [x] Accurate `page_start` and `page_end` persistence per chunk
- [x] Private Supabase Storage bucket migration with RLS user isolation policies
- [x] Interactive document text inspector modal in frontend to review pages and chunks
- [x] 18 automated unit and integration tests passing with 100% success rate

### Week 3 — AI Tutor and RAG Engine
- [x] Provider-independent AI architecture (`BaseLLMProvider`, `BaseEmbeddingProvider`)
- [x] Google Gemini integration (`gemini-1.5-flash` / `text-embedding-004`) with usable free tier
- [x] OpenAI / Groq compatible alternative provider + offline deterministic Mock provider
- [x] Semantic vector retrieval engine with cosine similarity & configurable top-k filtering
- [x] `pgvector` database migration (003) with HNSW index and `match_document_chunks` RPC
- [x] Tutor system prompt with prompt injection firewall and zero hallucinated citations
- [x] Initial explanation modes: Beginner, Detailed, Step-by-Step, Example-Based
- [x] Structured JSON output validation (`answer`, `key_points`, `example`, `citations`, `grounded`)
- [x] Persistent study sessions and conversation history (`POST /chat`, `GET /sessions`, `DELETE /sessions`)
- [x] Frontend 3-panel interactive AI Tutor Workspace with live chat, source citation inspector, and session management
- [x] 27 automated unit and integration tests passing with 100% success rate

### Week 4 — Complete Study Workspace & Learning Experience
- [x] Full suite of 6 pedagogical tutor interaction modes:
  - **Beginner:** Simple analogies, accessible definitions, jargon-free explanations.
  - **Detailed:** High academic depth, formal definitions, mechanism breakdowns.
  - **Step-by-Step:** Sequential logical derivations with explicit bridges and milestones.
  - **Example-Based:** Concrete worked examples, realistic scenarios, and application cases.
  - **Socratic Inquiry:** Guiding discovery prompts and progressive hints without revealing answers prematurely.
  - **Exam Preparation:** High-yield definitions, structured model answers, self-test practice questions, and explicit disclaimer.
- [x] Integrated PDF viewing experience (`PdfViewer.jsx`) with authenticated streaming (`GET /documents/{id}/file`).
- [x] Dual-mode viewer: Native embedded PDF with page jumping + High-fidelity extracted text mode with zoom controls.
- [x] Interactive citation navigation: Clicking any `[Page X]` citation automatically jumps the PDF viewer to that exact page and highlights the excerpt.
- [x] Workspace layout modes: Split View (PDF + Tutor side by side), Chat Only, Document Only, and responsive mobile tab switcher.
- [x] Rich Markdown & code block formatting with syntax styling and one-click code copying.
- [x] Chat utility enhancements: Message timestamps, copy answer button with toast feedback, regenerate response, retry failed message.
- [x] Session lifecycle controls: Inline session title renaming (`PATCH /tutor/sessions/{id}`), session search filter, conversation clearing (`POST /tutor/sessions/{id}/clear`), and session deletion.
- [x] Document library management: Real-time search by title, sorting (date, title, page count, file size), status badges, and last study activity indicators.
- [x] Persistent student learning preferences: Explanation difficulty, preferred tutor mode, and learning goals in Settings and backend database (`PATCH /auth/preferences`).
- [x] Database migration `004_tutor_modes_and_preferences.sql` with check constraints and index optimizations.
- [x] 30 automated unit and integration tests passing with 100% success rate.

### Week 5 — Quiz Generation and Student Assessment
- [x] Quiz Creation Interface (`QuizzesPage.jsx`): Select processed PDF, question count (`5`, `10`, `15`), difficulty (`easy`, `medium`, `hard`), MCQ format, and scope (`Entire Document` or `Selected Topic` with extracted topic suggestions).
- [x] AI Quiz Generation & Quality Control Engine (`quiz_service.py`): Validates 4 unique options, single correct option index, non-empty explanations, verified source page citations & excerpts, and blocks duplicate questions.
- [x] Server-Side Assessment & Security: Correct answers and explanations are strictly withheld until submission (`GET /quizzes/{id}`), and grading is calculated exclusively on the server (`POST /quizzes/{id}/submit`).
- [x] Interactive Quiz Taking & Results UI (`QuizSessionPage.jsx`): Progress bar, elapsed timer, question navigator palette, submission confirmation modal, detailed score breakdown, per-question explanations with source page links, retake support, and attempt history reopening (`GET /quizzes/{id}/results`).
- [x] Database migration `005_quizzes_and_assessments.sql` extending `quizzes`, `quiz_questions`, and `quiz_attempts` with RLS policies.
- [x] 37 automated unit and integration tests passing with 100% success rate.

### Week 6 — Testing, Security, Deployment & Beta Launch
- [x] Security hardening: strict JWT audience enforcement, production block on demo tokens, log secret redaction filter, bounded streaming upload reads, sanitized `Content-Disposition` headers + `X-Content-Type-Options: nosniff`, student prompt-injection boundary (`<student_question>`), and sanitized AI error messages.
- [x] Quota & cost controls (`UsageService` + `SlidingWindowRateLimiter`): configurable free-plan limits (`5` PDFs, `50` monthly messages, `10` monthly quizzes, per-minute rate limit), live `usage_records` telemetry, `/api/v1/usage/me`, and `/api/v1/usage/summary`.
- [x] Fixed metadata persistence for `practice_questions` & `guiding_questions` in `tutor_service.py`, document readiness guard in chat, multi-page citation regex in `mock_provider.py`, and hybrid lexical fallback in `retrieval_service.py`.
- [x] Beta Launch & Trust UI: `LegalPage.jsx` (`/legal/privacy`, `/legal/terms`, `/legal/ai-disclaimer`, `/legal/acceptable-use`), `BetaFeedbackModal.jsx` wired to `POST /api/v1/feedback`, live free-plan quota bars in `Sidebar.jsx`, and transparent Free Beta limits section on `LandingPage.jsx`.
- [x] Multi-discipline AI quality evaluation (`backend/tests/eval_ai_quality.py`, `docs/AI_EVALUATION_REPORT.md`).
- [x] Production deployment configs & guides (`backend/Dockerfile`, `backend/.dockerignore`, `frontend/vercel.json`, `frontend/public/_redirects`, `docs/DEPLOYMENT_GUIDE.md`, `docs/LEGAL_AND_TRUST_DRAFTS.md`).
- [x] Database migration `006_beta_usage_and_feedback.sql`.
- [x] 45 automated unit, security, E2E, and evaluation tests passing with 100% success rate.
