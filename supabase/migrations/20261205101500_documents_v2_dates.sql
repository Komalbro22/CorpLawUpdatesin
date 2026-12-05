-- Phase 1b: Remove auto-today default on law_as_at and add nullable last_verified DATE
-- Target: PRIMARY Supabase database (site content DB)

ALTER TABLE public.documents
  ALTER COLUMN law_as_at DROP DEFAULT;

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS last_verified DATE;
