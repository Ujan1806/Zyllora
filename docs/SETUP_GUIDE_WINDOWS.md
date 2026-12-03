# Zyllora — Windows Installation and Setup Guide

This guide covers setup and running both the **FastAPI Backend** and **React + Vite Frontend** on Windows using PowerShell.

---

## Prerequisites

1. **Node.js**: v18+ or v20+ (`node -v`, `npm -v`)
2. **Python**: Python 3.10+ (Tested on Python 3.12.10)
3. **PowerShell**: Windows PowerShell 5.1 or PowerShell 7+

---

## 1. Backend Setup

### Step 1: Open PowerShell and navigate to the backend directory
```powershell
cd backend
```

### Step 2: Create a virtual environment (if not already created)
```powershell
python -m venv .venv
```
*(If `python` is not directly in your system PATH, use your local Python executable path e.g.: `& "C:\Path\To\Python312\python.exe" -m venv .venv`)*

### Step 3: Activate the virtual environment
```powershell
.\.venv\Scripts\Activate.ps1
```
*(If PowerShell shows an execution policy error, run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`)*

### Step 4: Install dependencies
```powershell
pip install -r requirements.txt
```

### Step 5: Configure Environment Variables
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```
Open `backend/.env` in your editor and configure:
- `SUPABASE_JWT_SECRET`: Found in your Supabase Dashboard under `Project Settings > API > JWT Settings > JWT Secret`.
- `AI_PROVIDER`: `gemini` (recommended free tier) or `mock` (for offline testing)
- `GEMINI_API_KEY`: Get a free key at [Google AI Studio](https://aistudio.google.com/app/apikey) (Free tier: 1,500 requests/day, 15 RPM).

### Step 6: Run Backend Automated Tests
```powershell
pytest -v
```
*(Runs 37 automated tests verifying JWT auth, PDF processing, semantic vector embeddings, RAG retrieval ranking, prompt injection firewall, all 6 tutor modes, session lifecycle, quiz generation QC, server-side grading, and cross-user isolation)*

### Step 7: Launch the FastAPI Backend Server
```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
The backend API is now running at:
- **Base URL**: `http://localhost:8000`
- **Swagger Documentation**: `http://localhost:8000/docs`
- **Health Check**: `http://localhost:8000/api/v1/health`
- **Documents API**: `http://localhost:8000/api/v1/documents`
- **Tutor Chat API**: `http://localhost:8000/api/v1/tutor/chat`
- **Tutor Sessions API**: `http://localhost:8000/api/v1/tutor/sessions`
- **Quizzes API**: `http://localhost:8000/api/v1/quizzes`
- **Preferences API**: `http://localhost:8000/api/v1/auth/preferences`

---

## 2. Database Migrations (Supabase PostgreSQL)

In your Supabase project's **SQL Editor**, execute the migration scripts in numerical sequence:
1. `database/migrations/001_initial_schema.sql` (Creates core tables, auth trigger, and RLS policies)
2. `database/migrations/002_storage_and_documents.sql` (Creates private `documents` storage bucket)
3. `database/migrations/003_pgvector_and_embeddings.sql` (Enables pgvector, HNSW index, and semantic search RPC)
4. `database/migrations/004_tutor_modes_and_preferences.sql` (Enables all 6 tutor modes, preferred_mode profile column, and index optimizations)
5. `database/migrations/005_quizzes_and_assessments.sql` (Extends quizzes, quiz_questions, and quiz_attempts with QC metadata and scoring fields)

---

## 3. Frontend Setup

### Step 1: Open a new PowerShell terminal and navigate to frontend
```powershell
cd frontend
```

### Step 2: Install npm dependencies
```powershell
npm install
```

### Step 3: Configure Environment Variables
Copy `.env.example` to `.env`:
```powershell
Copy-Item .env.example .env
```
Open `frontend/.env` and verify:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

### Step 4: Run the React Development Server
```powershell
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 4. Verification Checklist

1. **Health Check:** Open [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health) -> `{"status":"ok","version":"1.0.0","service":"zyllora-backend"}`
2. **Interactive UI:** Navigate to [http://localhost:5173](http://localhost:5173).
3. **Authentication:** Log in via Supabase or click "Demo Login" to test all authenticated views.
4. **Upload Document:** Drop a university syllabus or textbook PDF in the Dashboard.
5. **Study Workspace:** Click "AI Tutor" to launch the multi-panel study environment with integrated PDF reader and interactive page citations.
6. **Switch Modes:** Test explanations in Beginner, Detailed, Step-by-Step, Example-Based, Socratic, and Exam Prep modes.
7. **Session Controls:** Rename session, search sessions, clear chat history, and customize default preferences in Settings.
