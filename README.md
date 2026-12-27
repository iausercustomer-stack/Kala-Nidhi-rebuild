# Kala Nidhi — Smart Cataloguing Mobile/Web App for Marginalised Artisans (`SIH26090`)

**Team Identifier:** `KALA_NIDHI_C6K9`  
**Academic Context:** B.Tech, Computer Science & Engineering — Babu Banarasi Das Institute of Technology & Management (BBDITM), Lucknow, Uttar Pradesh (affiliated to AKTU)  
**Team Members:**
- Yuvraj Shukla (`2500540100228`)
- Jyoti Maurya (Lateral Entry — roll number not supplied)
- Rishabh (Lateral Entry — roll number not supplied)

**Academic References:** Ms. Deepanshi Verma (Assistant Professor, CSE) and Dr. Anurag Tiwari (Head of Department, CSE) *(confirm against latest institute template if referenced in formal submissions)*.  
**Hackathon Status Note:** Recorded as shortlisted at BBDITM for Smart India Hackathon 2026.

---

## 1. Overview & Intended Purpose

Kala Nidhi is a lightweight, responsive, bilingual (**English / Hindi**) static multi-page web application designed to help rural and marginalised artisans build organised digital catalogues of handmade products and make product details easier for buyers to browse.

### Architecture Summary
- **Frontend:** Static HTML5 + CSS3 + Vanilla JavaScript (`script.js`) — **zero frontend framework, zero bundler, zero build step**.
- **Backend & Database:** Standardised on **Supabase PostgreSQL** with **Row-Level Security (RLS)** and Supabase Auth (resolving earlier mixed notes that mentioned MySQL).
- **Media Storage:** Supabase Storage (`product-images` bucket, 5 MiB limit, `image/jpeg`, `image/png`, `image/webp`, owner-scoped write/delete policies).
- **Translation Assistance:** **MyMemory API** (`https://api.mymemory.translated.net/get`) with defensive rate-limit/offline fallback (Google Translate is intentionally excluded).
- **Browser APIs:** `MediaDevices.getUserMedia` camera capture (with standard file-upload fallback) and `Web Speech API` (`SpeechRecognition` / `webkitSpeechRecognition` dictation + `speechSynthesis` read-aloud, with full keyboard fallback).
- **Assistant Widget:** Sign-in-gated, **strictly advice-only** `Need Help?` widget with zero database reads/writes/mutations and zero exposed AI API keys.

---

## 2. Project File Inventory

| File | Purpose |
| :--- | :--- |
| `index.html` | Main English landing page routing artisans and buyers |
| `indexhindi.html` | Main Hindi landing page with full parity to `index.html` |
| `login.html` | English Supabase Auth login page with inline validation |
| `login_hindi.html` | Hindi login page with full parity to `login.html` |
| `signup.html` | English registration page (`artisan` / `buyer` role selection) |
| `signup_hindi.html` | Hindi registration page with full parity to `signup.html` |
| `buyer.html` | Buyer-facing catalogue browsing experience (`public_catalogue_listings`) |
| `buyer-signup.html` | Dedicated buyer registration page |
| `artisandashboard.html` | Protected artisan workspace for CRUD, camera/file upload, voice dictation, and MyMemory translation |
| `artisan_store.html` | Public-safe artisan storefront view (`public_artisan_profiles` + `public_catalogue_listings`) |
| `styles.css` | Earthy craft-oriented responsive CSS3 design system (`360px`–`1440px+`) |
| `supabase-config.js` | Public-only Supabase URL & Publishable/Anon Key configuration |
| `script.js` | Centralized Supabase client, auth/role guards, CRUD, MyMemory, camera, speech, and `Need Help?` widget |
| `.env.example` | Reference template for public Supabase environment variables |
| `supabase/config.toml` | Supabase local & project configuration |
| `supabase/migrations/20261022000000_price_check_shared_quota.sql` | Shared server-side quota table & `consume_price_check_quota` RPC |
| `supabase/migrations/20261022000001_artisan_role_security.sql` | Role enum, role sanitizer, and `prevent_role_self_escalation()` trigger |
| `supabase/migrations/20261022000002_canonical_application_schema.sql` | `profiles`, `products`, `product_media`, triggers, and `product-images` bucket |
| `supabase/migrations/20261022000003_database_security_hardening.sql` | RLS enabled on all tables, least-privilege grants, and Storage RLS policies |
| `supabase/migrations/20261022000004_public_profile_projection.sql` | Read-only `public_artisan_profiles` and `public_catalogue_listings` views |
| `supabase/migrations/20261022000005_validate_application_constraints.sql` | Explicit `CHECK` constraints and query indexes |

---

## 3. Local Run & Supabase Setup Steps

### Step 1: Serve the Static Frontend Locally
No build step is needed. From the project root, run any static HTTP server:
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080/index.html` (or `http://localhost:8080/indexhindi.html`).

### Step 2: Create & Configure Your Supabase Project
1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **SQL Editor** and run the 6 migration files in `supabase/migrations/` in exact timestamp order:
   1. `20261022000000_price_check_shared_quota.sql`
   2. `20261022000001_artisan_role_security.sql`
   3. `20261022000002_canonical_application_schema.sql`
   4. `20261022000003_database_security_hardening.sql`
   5. `20261022000004_public_profile_projection.sql`
   6. `20261022000005_validate_application_constraints.sql`
3. Verify in **Storage** that the `product-images` bucket exists (`public = true`, 5 MiB limit, `image/jpeg`, `image/png`, `image/webp`).
4. Go to **Authentication -> URL Configuration** and set:
   - **Site URL:** `http://localhost:8080` (or your static hosting URL)
   - **Redirect URLs:** include `index.html`, `indexhindi.html`, `login.html`, `login_hindi.html`, `artisandashboard.html`, and `buyer.html`.
5. Go to **Project Settings -> API** and copy your **Project URL** and **Publishable / Anon Key** into `supabase-config.js`.
   - **Security Rule:** NEVER copy `service_role` keys or database passwords into any client-side file.

---

## 4. Scope Boundaries & Known Technical Limitations

### Intentionally Out of Scope (Not Implemented)
- Online checkout, payment gateways, refunds, or shopping-cart transactions
- Order management, shipping, delivery tracking, or logistics fulfilment
- Commissions, subscriptions, or artisan payout settlements
- Government scheme discovery or benefit disbursement
- Blockchain provenance or third-party authenticity badges
- Administrator role or admin dashboard
- Autonomous AI description generation or live sales/revenue analytics

### Known Technical Limitations
- **MyMemory API Free-Tier Limits:** Anonymous requests are subject to daily character limits and occasional latency; the app falls back to original text and advises human review of craft terms.
- **Browser API Variance:** `MediaDevices.getUserMedia` requires `HTTPS` (or `localhost`) and explicit camera permission; `SpeechRecognition` is primarily supported in Chromium-based browsers. Both have full manual fallbacks.
- **Low-Bandwidth Field Testing:** Real-world performance on rural 2G/3G networks and usability testing with rural artisans remain to be conducted.

---

## 5. Future Enhancements (Planned / Future Scope)

- Advanced multi-facet search, price-range, and regional craft filters
- Richer artisan biographies and craft process stories
- Client-side low-bandwidth image compression before upload
- Guided contextual step-by-step listing forms
- Privacy-conscious engagement analytics
- Expanded regional Indian languages beyond English and Hindi
- Structured usability testing with rural artisan communities

---

## 6. Synced UI/UX & Feature Upgrades (`preview.html` + `assets/`)

Open `preview.html` via your local static server (`http://localhost:8080/preview.html`) to explore the full redesigned editorial showcase with all 7 interactive upgrades:
1. **Multi-Photo Craft Gallery (up to 4 photos)** with client-side image compression and a full-screen Product Detail Zoom Lightbox.
2. **Guided 4-Step Artisan Listing Wizard** (Photos -> Details -> Price -> Publish) with live character counters, Duplicate, and Archive/Publish controls.
3. **Printable QR Store Card & Exhibition Poster** with `Download Poster PNG`, `Copy Store Link`, and `@media print` support.
4. **Artisan Craft Supplies & Raw Materials Store** with quantity steppers, live bulk material budget calculator, and editable bilingual Supplier Inquiry templates.
5. **Multi-Facet Buyer Filters** (Max Price slider, Region filter, Saved Crafts wishlist) and **Side-by-Side Craft Comparison** (up to 3 items).
6. **Craft Provenance & Care Guide** on Product Detail pages and **Context-Aware `Need Help?` Guide** (strictly sign-in-gated and advice-only).
7. **Native Hindi Product & Supply Parity** plus **Offline Local Draft Auto-Save** (`localStorage`) and `manifest.json` PWA metadata.

---

## 7. Phase 2 Upgrades & Migration 7

- **Migration 7 (`supabase/migrations/20261022000006_bilingual_gallery_and_care_fields.sql`)**: Run after Migration 6 to add `title_hi`, `description_hi`, `care_instructions`, and `images` (`jsonb`, max 4 items) to `public.products` and `public.public_catalogue_listings`.
- **Phase 2 Features Synced into `preview.html`**:
  - **#9 Fair Price & Margin Helper** (Step 3 of Artisan Wizard)
  - **#10 Printable Artisan Catalogue Lookbook & Brochure** (`@media print` + `.html` export)
  - **#11 CSV / JSON Catalogue Export & Validated Bulk Import**
  - **#12 Bilingual Voice-Guided Step Walkthrough** (`speechSynthesis` `en-IN` / `hi-IN`)
  - **#14 Curated Craft Collections & Shareable Wishlist**
  - **#15 Buyer Custom / Bulk Craft Inquiry Builder** (no fake checkout)
  - **#16 Low-Data & Accessibility Controls** (`Aa`: Large Text, High Contrast, Data-Saver Mode)
