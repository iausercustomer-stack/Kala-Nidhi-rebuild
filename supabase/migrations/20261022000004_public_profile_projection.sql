-- Migration 5: Public-Safe Artisan Profile & Catalogue Projections
-- Project: Kala Nidhi (SIH26090)
-- Exposes only non-sensitive artisan display fields to buyers and anonymous visitors
-- without leaking private email, phone, or internal account metadata.

CREATE OR REPLACE VIEW public.public_artisan_profiles AS
SELECT
    p.id,
    p.display_name,
    p.craft_specialty,
    p.village_or_city,
    p.state_region,
    p.bio,
    p.preferred_language,
    p.created_at
FROM public.profiles p
WHERE p.role = 'artisan';

COMMENT ON VIEW public.public_artisan_profiles IS
    'Read-only public projection of artisan profiles exposing only non-sensitive display fields.';

CREATE OR REPLACE VIEW public.public_catalogue_listings AS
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
    ap.state_region AS artisan_state_region
FROM public.products pr
JOIN public.public_artisan_profiles ap
    ON ap.id = pr.artisan_id
WHERE pr.status = 'published';

COMMENT ON VIEW public.public_catalogue_listings IS
    'Public buyer-facing view joining published handmade products with safe artisan display fields.';

REVOKE ALL ON TABLE public.public_artisan_profiles FROM PUBLIC;
REVOKE ALL ON TABLE public.public_catalogue_listings FROM PUBLIC;

GRANT SELECT ON TABLE public.public_artisan_profiles TO anon, authenticated;
GRANT SELECT ON TABLE public.public_catalogue_listings TO anon, authenticated;
