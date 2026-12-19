import json
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List, Optional
import numpy as np

from app.config import settings
from app.utils.logger import logger


class DocumentDB:
    """
    Data persistence manager for documents, chunks, embeddings, and chat sessions.
    Ensures ACID compliance, cascading deletes, strict user ownership filtering,
    and supports both live Supabase DB and local embedded SQLite for testing and development.
    """

    def __init__(self, db_path: Optional[str] = None):
        if db_path:
            self.db_path = Path(db_path)
        else:
            storage_dir = Path(settings.LOCAL_STORAGE_DIR)
            storage_dir.mkdir(parents=True, exist_ok=True)
            self.db_path = storage_dir / "zyllora_data.sqlite3"

        self._init_db()

    def _get_connection(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    def _init_db(self):
        """Initializes tables matching the Supabase PostgreSQL schema."""
        with self._get_connection() as conn:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS documents (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    storage_path TEXT NOT NULL,
                    file_size INTEGER NOT NULL,
                    page_count INTEGER DEFAULT 0,
                    status TEXT NOT NULL CHECK(status IN ('uploading', 'processing', 'ready', 'failed')),
                    error_message TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS document_chunks (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    page_start INTEGER NOT NULL,
                    page_end INTEGER NOT NULL,
                    chunk_index INTEGER NOT NULL,
                    content TEXT NOT NULL,
                    embedding TEXT,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS document_pages (
                    id TEXT PRIMARY KEY,
                    document_id TEXT NOT NULL,
                    page_number INTEGER NOT NULL,
                    content TEXT NOT NULL,
                    char_count INTEGER NOT NULL,
                    has_text INTEGER NOT NULL,
                    warning TEXT,
                    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS chat_sessions (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    document_id TEXT NOT NULL,
                    title TEXT NOT NULL DEFAULT 'New Study Session',
                    mode TEXT NOT NULL DEFAULT 'detailed',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS chat_messages (
                    id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
                    content TEXT NOT NULL,
                    metadata TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS profiles (
                    id TEXT PRIMARY KEY,
                    email TEXT,
                    full_name TEXT,
                    field_of_study TEXT,
                    explanation_level TEXT DEFAULT 'intermediate',
                    preferred_mode TEXT DEFAULT 'detailed',
                    learning_goal TEXT DEFAULT 'understanding',
                    onboarding_completed INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_doc_user ON documents(user_id);
                CREATE INDEX IF NOT EXISTS idx_chunk_doc ON document_chunks(document_id, chunk_index);
                CREATE INDEX IF NOT EXISTS idx_pages_doc ON document_pages(document_id, page_number);
                CREATE INDEX IF NOT EXISTS idx_chat_sess_user ON chat_sessions(user_id);
                CREATE INDEX IF NOT EXISTS idx_chat_sess_doc ON chat_sessions(document_id);
                CREATE INDEX IF NOT EXISTS idx_chat_msg_sess ON chat_messages(session_id);

                CREATE TABLE IF NOT EXISTS quizzes (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    document_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    difficulty TEXT NOT NULL CHECK(difficulty IN ('easy', 'medium', 'hard')) DEFAULT 'medium',
                    question_type TEXT NOT NULL CHECK(question_type IN ('mcq')) DEFAULT 'mcq',
                    scope TEXT NOT NULL CHECK(scope IN ('entire_document', 'topic')) DEFAULT 'entire_document',
                    topic TEXT,
                    num_questions INTEGER NOT NULL DEFAULT 5,
                    status TEXT NOT NULL DEFAULT 'generated',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS quiz_questions (
                    id TEXT PRIMARY KEY,
                    quiz_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    question_index INTEGER NOT NULL DEFAULT 0,
                    question_text TEXT NOT NULL,
                    options TEXT NOT NULL,
                    correct_option_index INTEGER NOT NULL CHECK(correct_option_index BETWEEN 0 AND 3),
                    explanation TEXT NOT NULL,
                    difficulty TEXT NOT NULL DEFAULT 'medium',
                    source_page INTEGER,
                    source_chunk_id TEXT,
                    source_excerpt TEXT,
                    is_verified INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS quiz_attempts (
                    id TEXT PRIMARY KEY,
                    quiz_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    answers TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    max_score INTEGER NOT NULL,
                    percentage REAL NOT NULL DEFAULT 0.0,
                    correct_count INTEGER NOT NULL DEFAULT 0,
                    incorrect_count INTEGER NOT NULL DEFAULT 0,
                    time_spent_seconds INTEGER DEFAULT 0,
                    completed_at TEXT NOT NULL,
                    FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_quizzes_user ON quizzes(user_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, question_index ASC);
                CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz ON quiz_attempts(quiz_id, completed_at DESC);

                CREATE TABLE IF NOT EXISTS usage_records (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    metric_type TEXT NOT NULL CHECK(metric_type IN ('pdf_upload', 'chat_message', 'quiz_generation')),
                    quantity INTEGER NOT NULL DEFAULT 1,
                    metadata TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS feedback_reports (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    category TEXT NOT NULL CHECK(category IN ('feedback', 'bug_report', 'feature_request', 'ai_quality')),
                    subject TEXT NOT NULL,
                    message TEXT NOT NULL,
                    page_context TEXT,
                    status TEXT NOT NULL DEFAULT 'open',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS beta_events (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    event_name TEXT NOT NULL,
                    metadata TEXT DEFAULT '{}',
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_usage_user_metric ON usage_records(user_id, metric_type, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_feedback_user ON feedback_reports(user_id, created_at DESC);
                CREATE INDEX IF NOT EXISTS idx_beta_events_name ON beta_events(event_name, created_at DESC);
            """)

            # Upgrade columns if upgrading existing database
            try:
                conn.execute("ALTER TABLE document_chunks ADD COLUMN embedding TEXT;")
            except sqlite3.OperationalError:
                pass  # column already exists

            try:
                conn.execute("ALTER TABLE profiles ADD COLUMN preferred_mode TEXT DEFAULT 'detailed';")
            except sqlite3.OperationalError:
                pass

    # --------------------------------------------------------------------------
    # Document Operations
    # --------------------------------------------------------------------------
    def create_document(
        self,
        document_id: str,
        user_id: str,
        title: str,
        storage_path: str,
        file_size: int,
        status: str = "processing",
    ) -> Dict[str, Any]:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO documents (id, user_id, title, storage_path, file_size, page_count, status, error_message, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (document_id, user_id, title, storage_path, file_size, 0, status, None, now, now),
            )
        return self.get_document(document_id, user_id)

    def get_document(self, document_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        with self._get_connection() as conn:
            row = conn.execute(
                """
                SELECT d.*, 
                    (SELECT COUNT(*) FROM document_chunks WHERE document_id = d.id) as chunk_count
                FROM documents d
                WHERE d.id = ? AND d.user_id = ?
                """,
                (document_id, user_id),
            ).fetchone()
            if row:
                d = dict(row)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                d["updated_at"] = datetime.fromisoformat(d["updated_at"])
                return d
            return None

    def list_documents(self, user_id: str) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT d.*, 
                    (SELECT COUNT(*) FROM document_chunks WHERE document_id = d.id) as chunk_count
                FROM documents d
                WHERE d.user_id = ?
                ORDER BY d.created_at DESC
                """,
                (user_id,),
            ).fetchall()
            results = []
            for r in rows:
                d = dict(r)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                d["updated_at"] = datetime.fromisoformat(d["updated_at"])
                results.append(d)
            return results

    def update_status(
        self,
        document_id: str,
        status: str,
        page_count: Optional[int] = None,
        error_message: Optional[str] = None,
    ):
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            if page_count is not None:
                conn.execute(
                    """
                    UPDATE documents
                    SET status = ?, page_count = ?, error_message = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (status, page_count, error_message, now, document_id),
                )
            else:
                conn.execute(
                    """
                    UPDATE documents
                    SET status = ?, error_message = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (status, error_message, now, document_id),
                )

    def save_pages_and_chunks(
        self,
        document_id: str,
        user_id: str,
        pages: List[Dict[str, Any]],
        chunks: List[Dict[str, Any]],
    ):
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute("DELETE FROM document_pages WHERE document_id = ?", (document_id,))
            conn.execute("DELETE FROM document_chunks WHERE document_id = ?", (document_id,))

            for page in pages:
                page_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO document_pages (id, document_id, page_number, content, char_count, has_text, warning)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        page_id,
                        document_id,
                        page["page_number"],
                        page["text"],
                        page["char_count"],
                        1 if page["has_text"] else 0,
                        page.get("warning"),
                    ),
                )

            for chunk in chunks:
                chunk_id = str(uuid.uuid4())
                emb_json = json.dumps(chunk.get("embedding")) if chunk.get("embedding") else None
                conn.execute(
                    """
                    INSERT INTO document_chunks (id, document_id, user_id, page_start, page_end, chunk_index, content, embedding, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        chunk_id,
                        document_id,
                        user_id,
                        chunk["page_start"],
                        chunk["page_end"],
                        chunk["chunk_index"],
                        chunk["content"],
                        emb_json,
                        now,
                    ),
                )

    def get_page(self, document_id: str, user_id: str, page_number: int) -> Optional[Dict[str, Any]]:
        doc = self.get_document(document_id, user_id)
        if not doc:
            return None

        with self._get_connection() as conn:
            page_row = conn.execute(
                """
                SELECT * FROM document_pages
                WHERE document_id = ? AND page_number = ?
                """,
                (document_id, page_number),
            ).fetchone()

            if not page_row:
                return None

            chunk_rows = conn.execute(
                """
                SELECT id, document_id, page_start, page_end, chunk_index, content, created_at
                FROM document_chunks
                WHERE document_id = ? AND page_start <= ? AND page_end >= ?
                ORDER BY chunk_index ASC
                """,
                (document_id, page_number, page_number),
            ).fetchall()

            chunks = []
            for c in chunk_rows:
                cd = dict(c)
                cd["created_at"] = datetime.fromisoformat(cd["created_at"])
                chunks.append(cd)

            return {
                "document_id": document_id,
                "page_number": page_number,
                "total_pages": doc["page_count"],
                "content": page_row["content"],
                "has_text": bool(page_row["has_text"]),
                "warning": page_row["warning"],
                "chunks": chunks,
            }

    def delete_document(self, document_id: str, user_id: str) -> Optional[str]:
        doc = self.get_document(document_id, user_id)
        if not doc:
            return None

        storage_path = doc["storage_path"]
        with self._get_connection() as conn:
            conn.execute("DELETE FROM documents WHERE id = ? AND user_id = ?", (document_id, user_id))

        return storage_path

    # --------------------------------------------------------------------------
    # Semantic Search / Cosine Similarity Retrieval
    # --------------------------------------------------------------------------
    def search_chunks(
        self,
        document_id: str,
        user_id: str,
        query_embedding: List[float],
        top_k: int = 5,
        similarity_threshold: float = 0.35,
    ) -> List[Dict[str, Any]]:
        """
        Executes cosine similarity search over chunks strictly bounded to document_id
        and owned by user_id to enforce multi-tenant isolation.
        """
        # First verify document ownership
        doc = self.get_document(document_id, user_id)
        if not doc:
            return []

        query_vec = np.array(query_embedding, dtype=np.float32)
        q_norm = np.linalg.norm(query_vec)
        if q_norm == 0:
            return []

        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, document_id, page_start, page_end, chunk_index, content, embedding
                FROM document_chunks
                WHERE document_id = ? AND user_id = ? AND embedding IS NOT NULL
                """,
                (document_id, user_id),
            ).fetchall()

            scored_chunks = []
            for row in rows:
                if not row["embedding"]:
                    continue
                try:
                    c_vec = np.array(json.loads(row["embedding"]), dtype=np.float32)
                    c_norm = np.linalg.norm(c_vec)
                    if c_norm > 0:
                        cos_sim = float(np.dot(query_vec, c_vec) / (q_norm * c_norm))
                    else:
                        cos_sim = 0.0

                    if cos_sim >= similarity_threshold:
                        scored_chunks.append({
                            "id": row["id"],
                            "document_id": row["document_id"],
                            "page_start": row["page_start"],
                            "page_end": row["page_end"],
                            "chunk_index": row["chunk_index"],
                            "content": row["content"],
                            "similarity": cos_sim,
                        })
                except Exception as e:
                    logger.warning(f"Error computing similarity for chunk {row['id']}: {e}")

            # Sort descending by similarity score
            scored_chunks.sort(key=lambda x: x["similarity"], reverse=True)
            return scored_chunks[:top_k]

    # --------------------------------------------------------------------------
    # Study Session & Chat History Operations
    # --------------------------------------------------------------------------
    def create_session(
        self,
        session_id: str,
        user_id: str,
        document_id: str,
        title: str = "New Study Session",
        mode: str = "detailed",
    ) -> Dict[str, Any]:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO chat_sessions (id, user_id, document_id, title, mode, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (session_id, user_id, document_id, title, mode, now, now),
            )
        return self.get_session(session_id, user_id)

    def get_session(self, session_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        with self._get_connection() as conn:
            row = conn.execute(
                """
                SELECT s.*, 
                    (SELECT COUNT(*) FROM chat_messages WHERE session_id = s.id) as message_count
                FROM chat_sessions s
                WHERE s.id = ? AND s.user_id = ?
                """,
                (session_id, user_id),
            ).fetchone()
            if row:
                d = dict(row)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                d["updated_at"] = datetime.fromisoformat(d["updated_at"])
                return d
            return None

    def list_sessions(self, user_id: str, document_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            if document_id:
                rows = conn.execute(
                    """
                    SELECT s.*, 
                        (SELECT COUNT(*) FROM chat_messages WHERE session_id = s.id) as message_count
                    FROM chat_sessions s
                    WHERE s.user_id = ? AND s.document_id = ?
                    ORDER BY s.updated_at DESC
                    """,
                    (user_id, document_id),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT s.*, 
                        (SELECT COUNT(*) FROM chat_messages WHERE session_id = s.id) as message_count
                    FROM chat_sessions s
                    WHERE s.user_id = ?
                    ORDER BY s.updated_at DESC
                    """,
                    (user_id,),
                ).fetchall()

            results = []
            for r in rows:
                d = dict(r)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                d["updated_at"] = datetime.fromisoformat(d["updated_at"])
                results.append(d)
            return results

    def update_session(
        self,
        session_id: str,
        user_id: str,
        title: Optional[str] = None,
        mode: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Updates title and/or pedagogical mode for a session owned by user_id."""
        existing = self.get_session(session_id, user_id)
        if not existing:
            return None

        now = datetime.utcnow().isoformat()
        updates = []
        params = []
        if title is not None:
            updates.append("title = ?")
            params.append(title.strip())
        if mode is not None:
            updates.append("mode = ?")
            params.append(mode)

        if not updates:
            return existing

        updates.append("updated_at = ?")
        params.append(now)
        params.extend([session_id, user_id])

        with self._get_connection() as conn:
            conn.execute(
                f"UPDATE chat_sessions SET {', '.join(updates)} WHERE id = ? AND user_id = ?",
                params,
            )
        return self.get_session(session_id, user_id)

    def update_session_title(self, session_id: str, user_id: str, title: str):
        return self.update_session(session_id, user_id, title=title)

    def clear_session_messages(self, session_id: str, user_id: str) -> int:
        """Deletes all messages in a session while preserving the session container."""
        existing = self.get_session(session_id, user_id)
        if not existing:
            return 0

        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            cursor = conn.execute("DELETE FROM chat_messages WHERE session_id = ?", (session_id,))
            cleared_count = cursor.rowcount
            conn.execute("UPDATE chat_sessions SET updated_at = ? WHERE id = ?", (now, session_id))
            return cleared_count

    def get_or_create_profile(
        self,
        user_id: str,
        email: Optional[str] = None,
        full_name: Optional[str] = None,
        field_of_study: Optional[str] = None,
        explanation_level: Optional[str] = None,
        preferred_mode: Optional[str] = None,
        learning_goal: Optional[str] = None,
        onboarding_completed: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Gets or creates persistent student learning preferences profile."""
        with self._get_connection() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE id = ?", (user_id,)).fetchone()
            if row:
                d = dict(row)
                d["onboarding_completed"] = bool(d["onboarding_completed"])
                # Sync incoming non-null claims from auth metadata if present
                sync_updates = {}
                if full_name and d.get("full_name") != full_name:
                    sync_updates["full_name"] = full_name
                if field_of_study and d.get("field_of_study") != field_of_study:
                    sync_updates["field_of_study"] = field_of_study
                if explanation_level and d.get("explanation_level") != explanation_level:
                    sync_updates["explanation_level"] = explanation_level
                if preferred_mode and d.get("preferred_mode") != preferred_mode:
                    sync_updates["preferred_mode"] = preferred_mode
                if learning_goal and d.get("learning_goal") != learning_goal:
                    sync_updates["learning_goal"] = learning_goal
                if onboarding_completed is not None and d.get("onboarding_completed") != onboarding_completed:
                    sync_updates["onboarding_completed"] = 1 if onboarding_completed else 0

                if sync_updates:
                    set_clauses = [f"{k} = ?" for k in sync_updates.keys()]
                    vals = list(sync_updates.values())
                    vals.append(user_id)
                    conn.execute(f"UPDATE profiles SET {', '.join(set_clauses)} WHERE id = ?", vals)
                    d.update(sync_updates)
                    d["onboarding_completed"] = bool(d["onboarding_completed"])

                return d

            now = datetime.utcnow().isoformat()
            exp_lvl = explanation_level or "intermediate"
            pref_mode = preferred_mode or "detailed"
            goal = learning_goal or "understanding"
            ob = 1 if onboarding_completed else 0
            fos = field_of_study or ""

            conn.execute(
                """
                INSERT INTO profiles (id, email, full_name, field_of_study, explanation_level, preferred_mode, learning_goal, onboarding_completed, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (user_id, email, full_name, fos, exp_lvl, pref_mode, goal, ob, now, now),
            )
            return {
                "id": user_id,
                "email": email,
                "full_name": full_name,
                "field_of_study": fos,
                "explanation_level": exp_lvl,
                "preferred_mode": pref_mode,
                "learning_goal": goal,
                "onboarding_completed": bool(ob),
                "created_at": now,
                "updated_at": now,
            }

    def update_profile(self, user_id: str, updates: Dict[str, Any]) -> Dict[str, Any]:
        """Updates profile preferences in persistent database."""
        self.get_or_create_profile(user_id)
        allowed = [
            "full_name",
            "field_of_study",
            "explanation_level",
            "preferred_mode",
            "learning_goal",
            "onboarding_completed",
        ]
        filtered = {k: v for k, v in updates.items() if k in allowed and v is not None}
        if "onboarding_completed" in filtered:
            filtered["onboarding_completed"] = 1 if filtered["onboarding_completed"] else 0

        if not filtered:
            return self.get_or_create_profile(user_id)

        now = datetime.utcnow().isoformat()
        filtered["updated_at"] = now

        set_clauses = [f"{col} = ?" for col in filtered.keys()]
        values = list(filtered.values())
        values.append(user_id)

        with self._get_connection() as conn:
            conn.execute(
                f"UPDATE profiles SET {', '.join(set_clauses)} WHERE id = ?",
                values,
            )
        return self.get_or_create_profile(user_id)

    def delete_session(self, session_id: str, user_id: str) -> bool:
        with self._get_connection() as conn:
            cursor = conn.execute(
                "DELETE FROM chat_sessions WHERE id = ? AND user_id = ?",
                (session_id, user_id),
            )
            return cursor.rowcount > 0

    def save_message(
        self,
        message_id: str,
        session_id: str,
        user_id: str,
        role: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        now = datetime.utcnow().isoformat()
        meta_json = json.dumps(metadata or {})
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO chat_messages (id, session_id, user_id, role, content, metadata, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (message_id, session_id, user_id, role, content, meta_json, now),
            )
            # Update parent session updated_at
            conn.execute("UPDATE chat_sessions SET updated_at = ? WHERE id = ?", (now, session_id))

        return {
            "id": message_id,
            "session_id": session_id,
            "role": role,
            "content": content,
            "metadata": metadata or {},
            "created_at": datetime.fromisoformat(now),
        }

    def get_session_messages(
        self,
        session_id: str,
        user_id: str,
        limit: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        # Verify session ownership first
        session = self.get_session(session_id, user_id)
        if not session:
            return []

        with self._get_connection() as conn:
            query = """
                SELECT id, session_id, role, content, metadata, created_at
                FROM chat_messages
                WHERE session_id = ?
                ORDER BY created_at ASC
            """
            if limit:
                # To get the last N messages in ascending order
                query = f"""
                    SELECT * FROM (
                        SELECT id, session_id, role, content, metadata, created_at
                        FROM chat_messages
                        WHERE session_id = ?
                        ORDER BY created_at DESC
                        LIMIT {int(limit)}
                    ) ORDER BY created_at ASC
                """
            rows = conn.execute(query, (session_id,)).fetchall()
            results = []
            for r in rows:
                d = dict(r)
                d["metadata"] = json.loads(d["metadata"] or "{}")
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                results.append(d)
            return results

    # --------------------------------------------------------------------------
    # Quiz & Assessment Operations (Week 5)
    # --------------------------------------------------------------------------
    def list_document_chunks(self, document_id: str, user_id: str) -> List[Dict[str, Any]]:
        """Retrieves all chunks for a document ordered by chunk_index, enforcing ownership."""
        doc = self.get_document(document_id, user_id)
        if not doc:
            return []

        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, document_id, page_start, page_end, chunk_index, content, created_at
                FROM document_chunks
                WHERE document_id = ? AND user_id = ?
                ORDER BY chunk_index ASC
                """,
                (document_id, user_id),
            ).fetchall()
            return [dict(r) for r in rows]

    def create_quiz_with_questions(
        self,
        quiz_id: str,
        user_id: str,
        document_id: str,
        title: str,
        difficulty: str,
        question_type: str,
        scope: str,
        topic: Optional[str],
        questions: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Atomically creates a quiz and its validated MCQ questions."""
        now = datetime.utcnow().isoformat()
        num_questions = len(questions)

        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO quizzes (
                    id, user_id, document_id, title, difficulty, question_type,
                    scope, topic, num_questions, status, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'generated', ?, ?)
                """,
                (
                    quiz_id,
                    user_id,
                    document_id,
                    title,
                    difficulty,
                    question_type,
                    scope,
                    topic,
                    num_questions,
                    now,
                    now,
                ),
            )

            for idx, q in enumerate(questions):
                q_id = q.get("id") or str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO quiz_questions (
                        id, quiz_id, user_id, question_index, question_text,
                        options, correct_option_index, explanation, difficulty,
                        source_page, source_chunk_id, source_excerpt, is_verified, created_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        q_id,
                        quiz_id,
                        user_id,
                        idx,
                        q["question_text"],
                        json.dumps(q["options"]),
                        int(q["correct_option_index"]),
                        q["explanation"],
                        q.get("difficulty", difficulty),
                        q.get("source_page"),
                        q.get("source_chunk_id"),
                        q.get("source_excerpt", ""),
                        1 if q.get("is_verified", True) else 0,
                        now,
                    ),
                )

        return self.get_quiz(quiz_id, user_id)

    def get_quiz(self, quiz_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves quiz metadata + document title + ordered questions for verified owner."""
        with self._get_connection() as conn:
            row = conn.execute(
                """
                SELECT q.*, d.title as document_title
                FROM quizzes q
                JOIN documents d ON q.document_id = d.id
                WHERE q.id = ? AND q.user_id = ?
                """,
                (quiz_id, user_id),
            ).fetchone()
            if not row:
                return None

            quiz_dict = dict(row)
            quiz_dict["created_at"] = datetime.fromisoformat(quiz_dict["created_at"])
            quiz_dict["updated_at"] = datetime.fromisoformat(quiz_dict["updated_at"])

            q_rows = conn.execute(
                """
                SELECT *
                FROM quiz_questions
                WHERE quiz_id = ? AND user_id = ?
                ORDER BY question_index ASC
                """,
                (quiz_id, user_id),
            ).fetchall()

            questions = []
            for qr in q_rows:
                qd = dict(qr)
                qd["options"] = json.loads(qd["options"])
                qd["is_verified"] = bool(qd["is_verified"])
                qd["created_at"] = datetime.fromisoformat(qd["created_at"])
                questions.append(qd)

            quiz_dict["questions"] = questions
            return quiz_dict

    def list_quizzes(
        self,
        user_id: str,
        document_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Lists quizzes owned by user along with latest attempt metrics."""
        with self._get_connection() as conn:
            base_query = """
                SELECT q.*, d.title as document_title,
                    (SELECT COUNT(*) FROM quiz_attempts a WHERE a.quiz_id = q.id) as attempt_count,
                    (SELECT a.id FROM quiz_attempts a WHERE a.quiz_id = q.id ORDER BY a.completed_at DESC LIMIT 1) as latest_attempt_id,
                    (SELECT a.score FROM quiz_attempts a WHERE a.quiz_id = q.id ORDER BY a.completed_at DESC LIMIT 1) as latest_score,
                    (SELECT a.max_score FROM quiz_attempts a WHERE a.quiz_id = q.id ORDER BY a.completed_at DESC LIMIT 1) as latest_max_score,
                    (SELECT a.percentage FROM quiz_attempts a WHERE a.quiz_id = q.id ORDER BY a.completed_at DESC LIMIT 1) as latest_percentage,
                    (SELECT a.completed_at FROM quiz_attempts a WHERE a.quiz_id = q.id ORDER BY a.completed_at DESC LIMIT 1) as last_attempted_at
                FROM quizzes q
                JOIN documents d ON q.document_id = d.id
                WHERE q.user_id = ?
            """
            params: List[Any] = [user_id]
            if document_id:
                base_query += " AND q.document_id = ?"
                params.append(document_id)

            base_query += " ORDER BY q.created_at DESC"
            rows = conn.execute(base_query, params).fetchall()

            results = []
            for r in rows:
                d = dict(r)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                d["updated_at"] = datetime.fromisoformat(d["updated_at"])
                if d.get("last_attempted_at"):
                    d["last_attempted_at"] = datetime.fromisoformat(d["last_attempted_at"])
                results.append(d)
            return results

    def delete_quiz(self, quiz_id: str, user_id: str) -> bool:
        with self._get_connection() as conn:
            cursor = conn.execute(
                "DELETE FROM quizzes WHERE id = ? AND user_id = ?",
                (quiz_id, user_id),
            )
            return cursor.rowcount > 0

    def save_quiz_attempt(
        self,
        attempt_id: str,
        quiz_id: str,
        user_id: str,
        answers: Dict[str, Optional[int]],
        score: int,
        max_score: int,
        percentage: float,
        correct_count: int,
        incorrect_count: int,
        time_spent_seconds: int = 0,
    ) -> Dict[str, Any]:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO quiz_attempts (
                    id, quiz_id, user_id, answers, score, max_score, percentage,
                    correct_count, incorrect_count, time_spent_seconds, completed_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    attempt_id,
                    quiz_id,
                    user_id,
                    json.dumps(answers),
                    score,
                    max_score,
                    percentage,
                    correct_count,
                    incorrect_count,
                    time_spent_seconds,
                    now,
                ),
            )

        return {
            "id": attempt_id,
            "quiz_id": quiz_id,
            "user_id": user_id,
            "answers": answers,
            "score": score,
            "max_score": max_score,
            "percentage": percentage,
            "correct_count": correct_count,
            "incorrect_count": incorrect_count,
            "time_spent_seconds": time_spent_seconds,
            "completed_at": datetime.fromisoformat(now),
        }

    def list_quiz_attempts(self, quiz_id: str, user_id: str) -> List[Dict[str, Any]]:
        """Returns all submitted attempts for a quiz owned by user_id, newest first."""
        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT *
                FROM quiz_attempts
                WHERE quiz_id = ? AND user_id = ?
                ORDER BY completed_at DESC
                """,
                (quiz_id, user_id),
            ).fetchall()

            attempts = []
            for r in rows:
                d = dict(r)
                d["answers"] = json.loads(d["answers"])
                d["completed_at"] = datetime.fromisoformat(d["completed_at"])
                attempts.append(d)
            return attempts

    # --------------------------------------------------------------------------
    # Usage Quotas, Cost Control & Beta Feedback Operations (Week 6)
    # --------------------------------------------------------------------------
    def count_user_documents(self, user_id: str) -> int:
        with self._get_connection() as conn:
            row = conn.execute(
                "SELECT COUNT(*) as cnt FROM documents WHERE user_id = ?",
                (user_id,),
            ).fetchone()
            return int(row["cnt"]) if row else 0

    def record_usage(
        self,
        record_id: str,
        user_id: str,
        metric_type: str,
        quantity: int = 1,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO usage_records (id, user_id, metric_type, quantity, metadata, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (record_id, user_id, metric_type, quantity, json.dumps(metadata or {}), now),
            )

    def get_user_monthly_usage(self, user_id: str) -> Dict[str, int]:
        """Aggregates usage counts for the current UTC calendar month."""
        month_prefix = datetime.utcnow().strftime("%Y-%m")
        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT metric_type, COALESCE(SUM(quantity), 0) as total
                FROM usage_records
                WHERE user_id = ? AND created_at LIKE ?
                GROUP BY metric_type
                """,
                (user_id, f"{month_prefix}%"),
            ).fetchall()
            counts = {"pdf_upload": 0, "chat_message": 0, "quiz_generation": 0}
            for r in rows:
                counts[r["metric_type"]] = int(r["total"])
            return counts

    def get_usage_resource_summary(self, user_id: Optional[str] = None) -> Dict[str, Any]:
        """Summarizes request counts and estimated tokens per feature for cost analysis."""
        with self._get_connection() as conn:
            if user_id:
                rows = conn.execute(
                    "SELECT metric_type, quantity, metadata FROM usage_records WHERE user_id = ?",
                    (user_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT metric_type, quantity, metadata FROM usage_records"
                ).fetchall()

        breakdown: Dict[str, Dict[str, Any]] = {
            "pdf_upload": {"requests": 0, "estimated_tokens": 0, "total_bytes": 0},
            "chat_message": {"requests": 0, "estimated_tokens": 0},
            "quiz_generation": {"requests": 0, "estimated_tokens": 0},
        }

        for r in rows:
            mtype = r["metric_type"]
            if mtype not in breakdown:
                continue
            meta = json.loads(r["metadata"] or "{}")
            breakdown[mtype]["requests"] += int(r["quantity"] or 1)
            breakdown[mtype]["estimated_tokens"] += int(meta.get("estimated_total_tokens", 0))
            if mtype == "pdf_upload":
                breakdown[mtype]["total_bytes"] += int(meta.get("file_size_bytes", 0))

        # Rank feature consuming the highest estimated tokens
        ai_features = ["chat_message", "quiz_generation"]
        highest_token_feature = max(ai_features, key=lambda f: breakdown[f]["estimated_tokens"])

        return {
            "scope": "user" if user_id else "global",
            "breakdown": breakdown,
            "total_estimated_tokens": sum(v["estimated_tokens"] for v in breakdown.values()),
            "highest_token_consumer": highest_token_feature,
        }

    def save_feedback_report(
        self,
        report_id: str,
        user_id: Optional[str],
        category: str,
        subject: str,
        message: str,
        page_context: Optional[str] = None,
    ) -> Dict[str, Any]:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO feedback_reports (id, user_id, category, subject, message, page_context, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
                """,
                (report_id, user_id, category, subject, message, page_context, now),
            )
        return {
            "id": report_id,
            "user_id": user_id,
            "category": category,
            "subject": subject,
            "message": message,
            "page_context": page_context,
            "status": "open",
            "created_at": datetime.fromisoformat(now),
        }

    def list_feedback_reports(self, user_id: str) -> List[Dict[str, Any]]:
        with self._get_connection() as conn:
            rows = conn.execute(
                """
                SELECT * FROM feedback_reports
                WHERE user_id = ?
                ORDER BY created_at DESC
                """,
                (user_id,),
            ).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["created_at"] = datetime.fromisoformat(d["created_at"])
                out.append(d)
            return out

    def record_beta_event(
        self,
        event_id: str,
        user_id: Optional[str],
        event_name: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        now = datetime.utcnow().isoformat()
        with self._get_connection() as conn:
            conn.execute(
                """
                INSERT INTO beta_events (id, user_id, event_name, metadata, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (event_id, user_id, event_name, json.dumps(metadata or {}), now),
            )


document_db = DocumentDB()
