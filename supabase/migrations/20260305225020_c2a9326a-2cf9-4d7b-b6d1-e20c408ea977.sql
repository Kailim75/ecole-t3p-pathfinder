
-- AI columns on document_templates
ALTER TABLE public.document_templates
  ADD COLUMN IF NOT EXISTS ai_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_instructions text,
  ADD COLUMN IF NOT EXISTS ai_draft_body text,
  ADD COLUMN IF NOT EXISTS ai_draft_schema jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ai_last_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS ai_last_run_at timestamptz;

-- QA columns on document_generation_jobs
ALTER TABLE public.document_generation_jobs
  ADD COLUMN IF NOT EXISTS qa_score int,
  ADD COLUMN IF NOT EXISTS qa_issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS qa_checked_at timestamptz;
