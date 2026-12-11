-- Add optional expert contributor profile columns to public.updates.
-- All four columns are nullable text and independent of is_sponsored.
ALTER TABLE public.updates
  ADD COLUMN IF NOT EXISTS contributor_role text,
  ADD COLUMN IF NOT EXISTS contributor_url text,
  ADD COLUMN IF NOT EXISTS contributor_bio text,
  ADD COLUMN IF NOT EXISTS contributor_linkedin_url text;
