-- Migration 4: Database Security Hardening & Row-Level Security (RLS)
-- Project: Kala Nidhi (SIH26090)
-- Enables RLS on all API-exposed tables, applies least-privilege grants, and defines Storage policies.

-- 1. Enable Row-Level Security on every API-exposed table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_check_quota ENABLE ROW LEVEL SECURITY;

-- 2. Least-privilege table & function grants
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.products FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.product_media FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.price_check_quota FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT ON TABLE public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
GRANT SELECT ON TABLE public.product_media TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.product_media TO authenticated;

REVOKE ALL ON FUNCTION public.consume_price_check_quota(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_price_check_quota(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- 3. RLS Policies: public.profiles (strictly owner-scoped; buyers use public_artisan_profiles view)
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = id
        AND role IN ('artisan', 'buyer')
    );

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (
        auth.uid() = id
        AND role IN ('artisan', 'buyer')
    );

-- 4. RLS Policies: public.products
DROP POLICY IF EXISTS "products_select_published_public" ON public.products;
CREATE POLICY "products_select_published_public"
    ON public.products
    FOR SELECT
    TO anon, authenticated
    USING (status = 'published');

DROP POLICY IF EXISTS "products_select_own_artisan" ON public.products;
CREATE POLICY "products_select_own_artisan"
    ON public.products
    FOR SELECT
    TO authenticated
    USING (auth.uid() = artisan_id);

DROP POLICY IF EXISTS "products_insert_own_artisan" ON public.products;
CREATE POLICY "products_insert_own_artisan"
    ON public.products
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = artisan_id
        AND public.current_user_role() = 'artisan'
    );

DROP POLICY IF EXISTS "products_update_own_artisan" ON public.products;
CREATE POLICY "products_update_own_artisan"
    ON public.products
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = artisan_id
        AND public.current_user_role() = 'artisan'
    )
    WITH CHECK (
        auth.uid() = artisan_id
        AND public.current_user_role() = 'artisan'
    );

DROP POLICY IF EXISTS "products_delete_own_artisan" ON public.products;
CREATE POLICY "products_delete_own_artisan"
    ON public.products
    FOR DELETE
    TO authenticated
    USING (
        auth.uid() = artisan_id
        AND public.current_user_role() = 'artisan'
    );

-- 5. RLS Policies: public.product_media
DROP POLICY IF EXISTS "product_media_select_published_or_own" ON public.product_media;
CREATE POLICY "product_media_select_published_or_own"
    ON public.product_media
    FOR SELECT
    TO anon, authenticated
    USING (
        owner_id = auth.uid()
        OR EXISTS (
            SELECT 1
            FROM public.products pr
            WHERE pr.id = product_media.product_id
              AND pr.status = 'published'
        )
    );

DROP POLICY IF EXISTS "product_media_insert_own_artisan" ON public.product_media;
CREATE POLICY "product_media_insert_own_artisan"
    ON public.product_media
    FOR INSERT
    TO authenticated
    WITH CHECK (
        auth.uid() = owner_id
        AND public.current_user_role() = 'artisan'
    );

DROP POLICY IF EXISTS "product_media_update_own_artisan" ON public.product_media;
CREATE POLICY "product_media_update_own_artisan"
    ON public.product_media
    FOR UPDATE
    TO authenticated
    USING (
        auth.uid() = owner_id
        AND public.current_user_role() = 'artisan'
    )
    WITH CHECK (
        auth.uid() = owner_id
        AND public.current_user_role() = 'artisan'
    );

DROP POLICY IF EXISTS "product_media_delete_own_artisan" ON public.product_media;
CREATE POLICY "product_media_delete_own_artisan"
    ON public.product_media
    FOR DELETE
    TO authenticated
    USING (
        auth.uid() = owner_id
        AND public.current_user_role() = 'artisan'
    );

-- 6. RLS Policies: storage.objects for 'product-images' bucket
DROP POLICY IF EXISTS "product_images_public_read" ON storage.objects;
CREATE POLICY "product_images_public_read"
    ON storage.objects
    FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "product_images_artisan_upload" ON storage.objects;
CREATE POLICY "product_images_artisan_upload"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'product-images'
        AND public.current_user_role() = 'artisan'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "product_images_artisan_update" ON storage.objects;
CREATE POLICY "product_images_artisan_update"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'product-images'
        AND owner = auth.uid()
        AND (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'product-images'
        AND owner = auth.uid()
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "product_images_artisan_delete" ON storage.objects;
CREATE POLICY "product_images_artisan_delete"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'product-images'
        AND owner = auth.uid()
        AND (storage.foldername(name))[1] = auth.uid()::text
    );
