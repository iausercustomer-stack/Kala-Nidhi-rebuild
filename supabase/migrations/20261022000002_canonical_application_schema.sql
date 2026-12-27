-- Migration 3: Canonical Application Schema & Storage Bucket
-- Project: Kala Nidhi (SIH26090)
-- Covers profiles, product listings, media metadata, triggers, and Storage bucket setup.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users / Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name text NOT NULL DEFAULT 'Kala Nidhi User',
    role text NOT NULL DEFAULT 'buyer',
    preferred_language text NOT NULL DEFAULT 'en',
    craft_specialty text,
    village_or_city text,
    state_region text,
    bio text,
    contact_email text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS
    'Account profiles linked 1:1 with auth.users. Private fields must never be exposed publicly; use public_artisan_profiles view.';

-- 2. Product Listings
CREATE TABLE IF NOT EXISTS public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    artisan_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL,
    price numeric(12, 2) NOT NULL,
    currency text NOT NULL DEFAULT 'INR',
    category text NOT NULL DEFAULT 'Handicraft',
    material text,
    dimensions text,
    language_code text NOT NULL DEFAULT 'en',
    image_path text,
    image_url text,
    status text NOT NULL DEFAULT 'published',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.products IS
    'Artisan-created handmade product catalogue entries displayed in artisan workspace, artisan store, and buyer marketplace.';

-- 3. Media Objects / Storage Metadata
CREATE TABLE IF NOT EXISTS public.product_media (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid REFERENCES public.products(id) ON DELETE CASCADE,
    owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    bucket_id text NOT NULL DEFAULT 'product-images',
    storage_path text NOT NULL UNIQUE,
    mime_type text NOT NULL,
    file_size_bytes bigint NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.product_media IS
    'Tracks uploaded or camera-captured product photographs stored in the product-images Supabase Storage bucket.';

-- 4. Helper Functions & Triggers
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT p.role
    FROM public.profiles p
    WHERE p.id = auth.uid()
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_role_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_role_self_escalation();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role text;
    v_lang text;
    v_name text;
BEGIN
    v_role := public.sanitize_signup_role(NEW.raw_user_meta_data ->> 'role');
    v_lang := CASE
        WHEN lower(COALESCE(NEW.raw_user_meta_data ->> 'preferred_language', 'en')) = 'hi' THEN 'hi'
        ELSE 'en'
    END;
    v_name := COALESCE(
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
        NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
        'Kala Nidhi User'
    );

    INSERT INTO public.profiles (
        id,
        display_name,
        role,
        preferred_language,
        craft_specialty,
        village_or_city,
        state_region,
        contact_email
    )
    VALUES (
        NEW.id,
        left(v_name, 100),
        v_role,
        v_lang,
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'craft_specialty'), ''),
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'village_or_city'), ''),
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'state_region'), ''),
        NEW.email
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_auth_user();

-- 5. Supabase Storage Bucket for Product Photographs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'product-images',
    'product-images',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
