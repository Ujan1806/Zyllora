-- ==============================================================================
-- ZYLLORA — Database Migration 005 (Week 5)
-- Description: Quiz generation, MCQ quality control metadata, and assessment history
-- Security: Strict Row Level Security (RLS) user isolation enforced
-- ==============================================================================

-- 1. Extend public.quizzes with configuration and scope fields
ALTER TABLE public.quizzes
ADD COLUMN IF NOT EXISTS question_type TEXT NOT NULL DEFAULT 'mcq'
    CHECK (question_type IN ('mcq'));

ALTER TABLE public.quizzes
ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'entire_document'
    CHECK (scope IN ('entire_document', 'topic'));

ALTER TABLE public.quizzes
ADD COLUMN IF NOT EXISTS topic TEXT;

ALTER TABLE public.quizzes
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quizzes' AND policyname = 'Users can update their own quizzes'
    ) THEN
        CREATE POLICY "Users can update their own quizzes"
            ON public.quizzes FOR UPDATE
            USING (auth.uid() = user_id)
            WITH CHECK (auth.uid() = user_id);
    END IF;
END $$;

-- 2. Extend public.quiz_questions with ordering, difficulty, and citation verification metadata
ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS question_index INT NOT NULL DEFAULT 0;

ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS difficulty TEXT NOT NULL DEFAULT 'medium'
    CHECK (difficulty IN ('easy', 'medium', 'hard'));

ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS source_chunk_id TEXT;

ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS source_excerpt TEXT;

ALTER TABLE public.quiz_questions
ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Extend public.quiz_attempts with server-computed percentage and breakdown metrics
ALTER TABLE public.quiz_attempts
ADD COLUMN IF NOT EXISTS percentage NUMERIC(5, 2) NOT NULL DEFAULT 0.0;

ALTER TABLE public.quiz_attempts
ADD COLUMN IF NOT EXISTS correct_count INT NOT NULL DEFAULT 0;

ALTER TABLE public.quiz_attempts
ADD COLUMN IF NOT EXISTS incorrect_count INT NOT NULL DEFAULT 0;

-- 4. Indexes for efficient quiz listing, question ordering, and attempt history retrieval
CREATE INDEX IF NOT EXISTS idx_quizzes_user_created
    ON public.quizzes(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_order
    ON public.quiz_questions(quiz_id, question_index ASC);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_completed
    ON public.quiz_attempts(quiz_id, completed_at DESC);
