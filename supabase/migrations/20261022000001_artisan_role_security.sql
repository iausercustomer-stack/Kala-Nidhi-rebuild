-- Migration 2: Artisan & Buyer Role Security Model
-- Project: Kala Nidhi (SIH26090)
-- Enforces strict artisan/buyer role boundaries with no client-side self-escalation
-- and intentionally excludes any administrator role.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'kala_nidhi_role' AND n.nspname = 'public'
    ) THEN
        CREATE TYPE public.kala_nidhi_role AS ENUM ('artisan', 'buyer');
    END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.sanitize_signup_role(p_raw_role text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
BEGIN
    IF lower(btrim(COALESCE(p_raw_role, ''))) = 'artisan' THEN
        RETURN 'artisan';
    END IF;
    RETURN 'buyer';
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
        IF COALESCE(auth.role(), '') IN ('authenticated', 'anon') THEN
            RAISE EXCEPTION 'Role changes are not permitted from client sessions.'
                USING ERRCODE = '42501';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.prevent_role_self_escalation() IS
    'Blocks authenticated or anonymous client sessions from self-escalating or mutating their account role.';
