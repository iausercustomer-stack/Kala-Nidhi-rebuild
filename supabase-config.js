/**
 * Kala Nidhi (SIH26090) — Public Client Configuration
 *
 * Replace the two placeholder values below with your Supabase Project URL
 * and Publishable (Anon) Key from:
 *   Supabase Dashboard -> Project Settings -> API
 *
 * SECURITY RULE:
 *   NEVER paste your `service_role` key, database password, or private API
 *   secrets into this file or any other client-side asset.
 */
window.KALA_NIDHI_CONFIG = {
  SUPABASE_URL: "https://dwvpjezegcuoqwnwoavk.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_IHfZIpjm0N8hjxNbP5Z1tw_cd4v7XgQ",
  STORAGE_BUCKET: "product-images",
  MAX_IMAGE_BYTES: 5 * 1024 * 1024, // 5 MiB
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
  MYMEMORY_ENDPOINT: "https://api.mymemory.translated.net/get"
};
