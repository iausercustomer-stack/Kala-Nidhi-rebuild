-- Migration 6: Explicit Application Constraints & Indexes
-- Project: Kala Nidhi (SIH26090)
-- Enforces required text lengths, non-negative prices, allowed enums, and query performance indexes.

-- Profiles constraints
ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_role_check,
    ADD CONSTRAINT profiles_role_check
        CHECK (role IN ('artisan', 'buyer')),
    DROP CONSTRAINT IF EXISTS profiles_language_check,
    ADD CONSTRAINT profiles_language_check
        CHECK (preferred_language IN ('en', 'hi')),
    DROP CONSTRAINT IF EXISTS profiles_display_name_len_check,
    ADD CONSTRAINT profiles_display_name_len_check
        CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 100);

-- Products constraints
ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_title_len_check,
    ADD CONSTRAINT products_title_len_check
        CHECK (char_length(btrim(title)) BETWEEN 2 AND 140),
    DROP CONSTRAINT IF EXISTS products_description_len_check,
    ADD CONSTRAINT products_description_len_check
        CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
    DROP CONSTRAINT IF EXISTS products_price_non_negative_check,
    ADD CONSTRAINT products_price_non_negative_check
        CHECK (price >= 0 AND price <= 10000000),
    DROP CONSTRAINT IF EXISTS products_currency_check,
    ADD CONSTRAINT products_currency_check
        CHECK (currency IN ('INR')),
    DROP CONSTRAINT IF EXISTS products_status_check,
    ADD CONSTRAINT products_status_check
        CHECK (status IN ('draft', 'published', 'archived')),
    DROP CONSTRAINT IF EXISTS products_language_check,
    ADD CONSTRAINT products_language_check
        CHECK (language_code IN ('en', 'hi'));

-- Product Media constraints
ALTER TABLE public.product_media
    DROP CONSTRAINT IF EXISTS product_media_mime_check,
    ADD CONSTRAINT product_media_mime_check
        CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
    DROP CONSTRAINT IF EXISTS product_media_size_check,
    ADD CONSTRAINT product_media_size_check
        CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880);

-- Quota constraints
ALTER TABLE public.price_check_quota
    DROP CONSTRAINT IF EXISTS price_check_quota_counts_check,
    ADD CONSTRAINT price_check_quota_counts_check
        CHECK (request_count >= 0 AND daily_limit > 0);

-- Indexes for buyer catalogue and artisan workspace queries
CREATE INDEX IF NOT EXISTS idx_products_artisan_id
    ON public.products (artisan_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_status_created_at
    ON public.products (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_products_category
    ON public.products (category)
    WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_product_media_product_id
    ON public.product_media (product_id);
