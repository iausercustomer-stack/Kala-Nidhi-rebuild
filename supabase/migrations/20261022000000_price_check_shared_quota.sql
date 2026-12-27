-- Migration 1: Shared Server-Side Quota Enforcement for Price-Check / Protected Operations
-- Project: Kala Nidhi (SIH26090)
-- Database Engine: Supabase PostgreSQL

CREATE TABLE IF NOT EXISTS public.price_check_quota (
    bucket_key text PRIMARY KEY,
    window_date date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
    request_count integer NOT NULL DEFAULT 0,
    daily_limit integer NOT NULL DEFAULT 100,
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.price_check_quota IS
    'Server-side shared quota ledger for rate-limited operations such as price-check or translation helpers.';

CREATE OR REPLACE FUNCTION public.consume_price_check_quota(
    p_scope text DEFAULT 'global_price_check',
    p_limit integer DEFAULT 100
)
RETURNS TABLE (
    allowed boolean,
    remaining integer,
    reset_date date
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_today date := (now() AT TIME ZONE 'utc')::date;
    v_safe_limit integer := GREATEST(1, LEAST(COALESCE(p_limit, 100), 10000));
    v_key text := COALESCE(NULLIF(btrim(p_scope), ''), 'global_price_check') || ':' || v_today::text;
    v_count integer;
BEGIN
    INSERT INTO public.price_check_quota (bucket_key, window_date, request_count, daily_limit, updated_at)
    VALUES (v_key, v_today, 1, v_safe_limit, now())
    ON CONFLICT (bucket_key) DO UPDATE
    SET request_count = CASE
            WHEN public.price_check_quota.request_count < public.price_check_quota.daily_limit
            THEN public.price_check_quota.request_count + 1
            ELSE public.price_check_quota.request_count
        END,
        updated_at = now()
    RETURNING public.price_check_quota.request_count INTO v_count;

    RETURN QUERY
    SELECT
        (v_count <= v_safe_limit) AS allowed,
        GREATEST(0, v_safe_limit - v_count) AS remaining,
        (v_today + INTERVAL '1 day')::date AS reset_date;
END;
$$;
