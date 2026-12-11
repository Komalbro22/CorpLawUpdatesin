-- Admin panel TOTP 2FA credentials, single-use backup codes, and replay-proof pending token tracking.
-- Locked down with RLS (service_role only; zero anon/authenticated access).

CREATE TABLE IF NOT EXISTS public.admin_totp_credentials (
  role text PRIMARY KEY CHECK (role IN ('admin', 'editor')),
  enabled boolean NOT NULL DEFAULT false,
  secret_encrypted text,
  pending_secret_encrypted text,
  last_used_step bigint,
  session_version integer NOT NULL DEFAULT 1,
  enrolled_at timestamptz,
  last_verified_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.admin_totp_backup_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('admin', 'editor')),
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_totp_backup_codes_unused_idx
  ON public.admin_totp_backup_codes (role)
  WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_2fa_used_tokens (
  jti text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);

ALTER TABLE public.admin_totp_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_totp_backup_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_2fa_used_tokens ENABLE ROW LEVEL SECURITY;

-- Ensure service_role has full CRUD privileges while anon/authenticated have none
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_totp_credentials TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_totp_backup_codes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_2fa_used_tokens TO service_role;

-- Ensure initial rows exist with enabled = false (no lockout before manual enrolment)
INSERT INTO public.admin_totp_credentials (role, enabled, session_version)
VALUES ('admin', false, 1), ('editor', false, 1)
ON CONFLICT (role) DO NOTHING;
