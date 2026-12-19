-- ==============================================================================
-- ZYLLORA — Database Migration 006 (Week 6)
-- Description: Beta usage tracking indexes, user feedback, bug reports & analytics
-- Security: Row Level Security (RLS) enforced on user-owned tables
-- ==============================================================================

-- 1. Optimize usage_records queries for monthly per-user quota checks
CREATE INDEX IF NOT EXISTS idx_usage_records_user_metric_date
    ON public.usage_records(user_id, metric_type, created_at DESC);

-- 2. FEEDBACK REPORTS TABLE (Beta feedback & bug reports)
CREATE TABLE IF NOT EXISTS public.feedback_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    category TEXT NOT NULL CHECK (category IN ('feedback', 'bug_report', 'feature_request', 'ai_quality')),
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    page_context TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.feedback_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own feedback reports"
    ON public.feedback_reports FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can submit feedback reports"
    ON public.feedback_reports FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE INDEX IF NOT EXISTS idx_feedback_reports_user_id ON public.feedback_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_feedback_reports_created ON public.feedback_reports(created_at DESC);

-- 3. BETA ANALYTICS EVENTS TABLE (Privacy-safe aggregate product telemetry)
CREATE TABLE IF NOT EXISTS public.beta_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    event_name TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.beta_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own beta events"
    ON public.beta_events FOR INSERT
    WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE INDEX IF NOT EXISTS idx_beta_events_name_created ON public.beta_events(event_name, created_at DESC);
