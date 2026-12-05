-- Phase 1: Normalized Documents v2 Schema (NON-DESTRUCTIVE — NOT EXECUTED YET)
-- Target: PRIMARY Supabase database (site content DB)
-- Preserves existing document_templates, site_settings, and legacy tables for dual-read & rollback.

-- 0. Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_documents_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Document Categories (Topic-only; NO 'document_sets' category)
CREATE TABLE IF NOT EXISTS public.document_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '📄',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_document_categories_updated_at ON public.document_categories;
CREATE TRIGGER trg_document_categories_updated_at
  BEFORE UPDATE ON public.document_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_documents_updated_at();

-- 2. Normalized Documents (single, set_parent, set_child; membership lives in document_set_items)
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  short_title TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  doc_type TEXT NOT NULL DEFAULT 'single' CHECK (doc_type IN ('single', 'set_parent', 'set_child')),
  is_set_member BOOLEAN NOT NULL DEFAULT false,
  category_id UUID REFERENCES public.document_categories(id) ON DELETE SET NULL,
  signatory TEXT,
  timing TEXT,
  governing_provision TEXT,
  applicable_to TEXT DEFAULT 'Private & Public Companies',
  law_as_at DATE DEFAULT CURRENT_DATE,
  version TEXT NOT NULL DEFAULT 'v1.0',
  reviewer_status TEXT NOT NULL DEFAULT 'under_review' CHECK (reviewer_status IN ('under_review', 'signed_off')),
  reviewer_name TEXT,
  reviewer_date DATE,
  body_markdown TEXT NOT NULL DEFAULT '',
  details_markdown TEXT NOT NULL DEFAULT '',
  common_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
  faq JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT,
  meta_description TEXT,
  canonical_url TEXT,
  keywords TEXT[] NOT NULL DEFAULT '{}'::text[],
  tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  ai_summary TEXT NOT NULL DEFAULT '',
  og_image TEXT,
  related_slugs TEXT[] NOT NULL DEFAULT '{}'::text[],
  has_generator BOOLEAN NOT NULL DEFAULT false,
  generator_url TEXT,
  legacy_download_route TEXT,
  featured BOOLEAN NOT NULL DEFAULT false,
  sort_weight INTEGER NOT NULL DEFAULT 0,
  -- Set-parent specific fields (populated when doc_type = 'set_parent')
  intro_markdown TEXT,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  pitfalls JSONB NOT NULL DEFAULT '[]'::jsonb,
  fee_tables_markdown TEXT,
  changelog JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Soft delete & timestamps
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_documents_updated_at();

CREATE INDEX IF NOT EXISTS idx_documents_slug ON public.documents(slug) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_status_type ON public.documents(status, doc_type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_category_id ON public.documents(category_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_set_member ON public.documents(is_set_member) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_documents_featured_weight ON public.documents(featured DESC, sort_weight DESC) WHERE deleted_at IS NULL;

-- 3. Join Table: Document Set Items (allows a document to be both standalone & a member of 1+ sets; allows shared step_numbers)
CREATE TABLE IF NOT EXISTS public.document_set_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  set_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL,
  display_order INTEGER NOT NULL,
  step_label TEXT,
  timing TEXT,
  signatory TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (set_id, document_id)
);

CREATE INDEX IF NOT EXISTS idx_document_set_items_set ON public.document_set_items(set_id, display_order, step_number);
CREATE INDEX IF NOT EXISTS idx_document_set_items_doc ON public.document_set_items(document_id);

-- 4. Document Versions (immutable snapshot on publish for revert)
CREATE TABLE IF NOT EXISTS public.document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  created_by TEXT DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_versions_doc_id ON public.document_versions(document_id, created_at DESC);

-- 5. Separate Document Events Table (views & downloads by format)
CREATE TABLE IF NOT EXISTS public.document_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'download_docx', 'download_pdf', 'download_png', 'copy', 'download_zip')),
  referrer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_events_slug_type ON public.document_events(slug, event_type, created_at DESC);

-- 6. Row-Level Security (RLS)
ALTER TABLE public.document_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_set_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_events ENABLE ROW LEVEL SECURITY;

-- Public read = active categories, published & non-deleted documents, and set items for published sets
DROP POLICY IF EXISTS "Public read active document categories" ON public.document_categories;
CREATE POLICY "Public read active document categories"
  ON public.document_categories FOR SELECT TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Public read published documents" ON public.documents;
CREATE POLICY "Public read published documents"
  ON public.documents FOR SELECT TO anon, authenticated
  USING (status = 'published' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "Public read published document set items" ON public.document_set_items;
CREATE POLICY "Public read published document set items"
  ON public.document_set_items FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.documents s
      WHERE s.id = document_set_items.set_id AND s.status = 'published' AND s.deleted_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM public.documents d
      WHERE d.id = document_set_items.document_id AND d.status = 'published' AND d.deleted_at IS NULL
    )
  );

-- Service role full access (admin API & migrations)
DROP POLICY IF EXISTS "Service role full access document_categories" ON public.document_categories;
CREATE POLICY "Service role full access document_categories"
  ON public.document_categories FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access documents" ON public.documents;
CREATE POLICY "Service role full access documents"
  ON public.documents FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access document_set_items" ON public.document_set_items;
CREATE POLICY "Service role full access document_set_items"
  ON public.document_set_items FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access document_versions" ON public.document_versions;
CREATE POLICY "Service role full access document_versions"
  ON public.document_versions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access document_events" ON public.document_events;
CREATE POLICY "Service role full access document_events"
  ON public.document_events FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Explicit table grants
GRANT SELECT ON public.document_categories TO anon, authenticated;
GRANT SELECT ON public.documents TO anon, authenticated;
GRANT SELECT ON public.document_set_items TO anon, authenticated;
GRANT ALL ON public.document_categories, public.documents, public.document_set_items, public.document_versions, public.document_events TO service_role;
