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
  SUPABASE_URL: "https://YOUR_PROJECT_REF.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY",
  STORAGE_BUCKET: "product-images",
  MAX_IMAGE_BYTES: 5 * 1024 * 1024, // 5 MiB
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
  MYMEMORY_ENDPOINT: "https://api.mymemory.translated.net/get"
};
