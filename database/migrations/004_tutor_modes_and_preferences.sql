-- ==============================================================================
-- ZYLLORA — Database Migration 004 (Week 4)
-- Description: Tutor modes expansion, profile preferences, and session optimization
-- Security: Strict RLS enforcement and user isolation preserved
-- ==============================================================================

-- 1. Add preferred_mode to public.profiles if not present
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS preferred_mode TEXT 
CHECK (preferred_mode IN ('beginner', 'detailed', 'step_by_step', 'example_based', 'socratic', 'exam_prep')) 
DEFAULT 'detailed';

-- 2. Ensure chat_sessions mode constraint supports all 6 modes
DO $$
BEGIN
    -- Drop existing check constraint if it exists to allow the updated check
    IF EXISTS (
        SELECT 1 
        FROM information_schema.constraint_column_usage 
        WHERE table_name = 'chat_sessions' AND column_name = 'mode'
    ) THEN
        ALTER TABLE public.chat_sessions DROP CONSTRAINT IF EXISTS chat_sessions_mode_check;
    END IF;

    -- Add updated check constraint with all 6 modes
    ALTER TABLE public.chat_sessions
    ADD CONSTRAINT chat_sessions_mode_check
    CHECK (mode IN ('beginner', 'detailed', 'step_by_step', 'example_based', 'socratic', 'exam_prep'));
EXCEPTION
    WHEN OTHERS THEN
        NULL;
END $$;

-- 3. Add composite indexes for efficient user session listing and sorting
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_updated 
    ON public.chat_sessions(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_doc_updated 
    ON public.chat_sessions(document_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created 
    ON public.chat_messages(session_id, created_at ASC);
