-- Migration 7: Native Bilingual Product Fields, Care Instructions & Multi-Photo Gallery
-- Project: Kala Nidhi (SIH26090)
-- Extends public.products and public.public_catalogue_listings without exposing private user data.

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS title_hi text,
    ADD COLUMN IF NOT EXISTS description_hi text,
    ADD COLUMN IF NOT EXISTS care_instructions text,
    ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_title_hi_len_check,
    ADD CONSTRAINT products_title_hi_len_check
        CHECK (title_hi IS NULL OR char_length(btrim(title_hi)) <= 140),
    DROP CONSTRAINT IF EXISTS products_description_hi_len_check,
    ADD CONSTRAINT products_description_hi_len_check
        CHECK (description_hi IS NULL OR char_length(btrim(description_hi)) <= 2000),
    DROP CONSTRAINT IF EXISTS products_care_len_check,
    ADD CONSTRAINT products_care_len_check
        CHECK (care_instructions IS NULL OR char_length(btrim(care_instructions)) <= 300),
    DROP CONSTRAINT IF EXISTS products_images_array_check,
    ADD CONSTRAINT products_images_array_check
        CHECK (jsonb_typeof(images) = 'array' AND jsonb_array_length(images) <= 4);

DROP VIEW IF EXISTS public.public_catalogue_listings;

CREATE VIEW public.public_catalogue_listings AS
SELECT
    pr.id,
    pr.artisan_id,
    pr.title,
    pr.description,
    pr.price,
    pr.currency,
    pr.category,
    pr.material,
    pr.dimensions,
    pr.language_code,
    pr.image_path,
    pr.image_url,
    pr.status,
    pr.created_at,
    pr.updated_at,
    ap.display_name AS artisan_name,
    ap.craft_specialty AS artisan_craft_specialty,
    ap.village_or_city AS artisan_village_or_city,
    ap.state_region AS artisan_state_region,
    pr.title_hi,
    pr.description_hi,
    pr.care_instructions,
    pr.images
FROM public.products pr
JOIN public.public_artisan_profiles ap
    ON ap.id = pr.artisan_id
WHERE pr.status = 'published';

REVOKE ALL ON TABLE public.public_catalogue_listings FROM PUBLIC;
GRANT SELECT ON TABLE public.public_catalogue_listings TO anon, authenticated;
