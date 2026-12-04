-- Unified Documents Metadata & SEO Extension (4 Dec 2026)
-- Adds full editorial, SEO, versioning, and legal-verification columns to document_templates
-- and adds a document_slug_redirects table for §3 URL-freeze / 308 redirect tracking.

ALTER TABLE document_templates
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS doc_type TEXT NOT NULL DEFAULT 'template',
  ADD COLUMN IF NOT EXISTS quick_answer TEXT,
  ADD COLUMN IF NOT EXISTS faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS governing_section TEXT,
  ADD COLUMN IF NOT EXISTS version TEXT NOT NULL DEFAULT 'v1.0',
  ADD COLUMN IF NOT EXISTS law_as_at DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS reviewer_name TEXT,
  ADD COLUMN IF NOT EXISTS reviewer_status TEXT NOT NULL DEFAULT 'under_review',
  ADD COLUMN IF NOT EXISTS reviewer_date DATE,
  ADD COLUMN IF NOT EXISTS needs_reverification BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reverification_notes TEXT,
  ADD COLUMN IF NOT EXISTS who_signs TEXT,
  ADD COLUMN IF NOT EXISTS when_filed TEXT,
  ADD COLUMN IF NOT EXISTS common_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS changelog JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS superseded_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS docx_url TEXT,
  ADD COLUMN IF NOT EXISTS pdf_url TEXT,
  ADD COLUMN IF NOT EXISTS downloads_word INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS downloads_pdf INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS document_slug_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  old_slug TEXT NOT NULL UNIQUE,
  new_slug TEXT NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE document_slug_redirects ENABLE ROW LEVEL SECURITY;
