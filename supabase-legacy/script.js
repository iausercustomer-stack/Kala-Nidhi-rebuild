/**
 * Kala Nidhi (SIH26090) — Shared Frontend Application Logic
 * Static HTML5 / CSS3 / Vanilla JavaScript (Zero framework, zero build step)
 *
 * Responsibilities:
 *  1. Single centralized Supabase client initialization (public URL + publishable/anon key only)
 *  2. Authentication, session persistence, and role-enforced route guards
 *  3. Artisan catalogue CRUD + Supabase Storage photo upload (JPEG/PNG/WebP <= 5 MiB)
 *  4. Buyer catalogue browsing & public-safe artisan store view
 *  5. English/Hindi language persistence & MyMemory API translation with fallbacks
 *  6. Browser Camera capture (MediaDevices.getUserMedia) with file-upload fallback
 *  7. Browser Speech (Web Speech API: SpeechRecognition + SpeechSynthesis) with graceful fallbacks
 *  8. Sign-in-gated, strictly advice-only "Need Help?" assistant widget (zero DB mutations)
 */

(function () {
  "use strict";

  const CONFIG = Object.assign(
    {
      SUPABASE_URL: "https://dwrdfttexspnjrtxgtmy.supabase.co",
      SUPABASE_ANON_KEY: "sb_publishable_4av4Z0Ce-wD_HX5RVMc06g_r5Kwztqy",
      STORAGE_BUCKET: "product-images",
      MAX_IMAGE_BYTES: 5 * 1024 * 1024,
      ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
      MYMEMORY_ENDPOINT: "https://api.mymemory.translated.net/get"
    },
    window.KALA_NIDHI_CONFIG || {}
  );

  const STATE = {
    supabase: null,
    configured: false,
    session: null,
    profile: null,
    lang: "en",
    page: "",
    activeStream: null,
    capturedBlob: null,
    capturedFileName: null,
    editingProductId: null,
    recognition: null,
    activeVoiceButton: null,
    artisanProducts: [],
    buyerProducts: []
  };

  /* ------------------------------------------------------------------------
   * Bilingual UI Strings (English & Hindi parity)
   * ---------------------------------------------------------------------- */
  const STRINGS = {
    en: {
      setupBanner:
        "Supabase backend is not configured yet. Add your public Project URL and Publishable/Anon Key in supabase-config.js to enable live sign-in, catalogue saving, and image uploads.",
      signedInAs: "Signed in as",
      logout: "Sign Out",
      login: "Sign In",
      signup: "Sign Up",
      loading: "Loading catalogue...",
      emptyCatalogue: "No published handmade products are available yet.",
      emptyArtisanProducts: "You have not added any products yet. Use the form to create your first catalogue entry.",
      pricePrefix: "₹",
      byArtisan: "Artisan",
      categoryLabel: "Category",
      materialLabel: "Material",
      dimensionsLabel: "Dimensions",
      translateBtn: "Translate to Hindi",
      translateLoading: "Translating...",
      translateDisclaimer: "Automated MyMemory translation — please review craft terms for accuracy.",
      translateFallback: "Translation service is temporarily unavailable or rate-limited. Showing original text.",
      readAloud: "Read Aloud",
      stopReading: "Stop",
      voiceDictate: "Voice Input",
      voiceListening: "Listening...",
      voiceUnsupported: "Voice dictation is not supported in this browser. Please type using the keyboard.",
      voicePermissionDenied: "Microphone permission was denied. You can continue typing normally.",
      cameraUnsupported: "Camera capture requires HTTPS (or localhost) and browser camera support. Use the file upload button instead.",
      cameraDenied: "Camera permission was denied or no camera was found. Please upload a photo from your device instead.",
      cameraCaptured: "Photo captured from camera and ready to upload.",
      invalidImageType: "Only JPEG, PNG, or WebP images are allowed.",
      invalidImageSize: "Image must be 5 MB or smaller.",
      invalidTitle: "Product name must be between 2 and 140 characters.",
      invalidDescription: "Description must be between 10 and 2000 characters.",
      invalidPrice: "Enter a valid non-negative price (₹0 to ₹1,00,00,000).",
      invalidEmail: "Enter a valid email address.",
      invalidPassword: "Password must be at least 6 characters.",
      invalidDisplayName: "Display name must be between 2 and 100 characters.",
      saveSuccess: "Product saved to your catalogue.",
      updateSuccess: "Product updated.",
      deleteSuccess: "Product deleted from your catalogue.",
      deleteConfirm: "Delete this product from your catalogue? This cannot be undone.",
      editBtn: "Edit",
      deleteBtn: "Delete",
      viewStoreBtn: "View Store",
      guardSignInNeeded: "Please sign in with an artisan account to manage your product catalogue.",
      guardArtisanOnly: "This workspace is restricted to artisan accounts. You are signed in as a buyer.",
      helpTitle: "Need Help?",
      helpFab: "Need Help?",
      helpGateTitle: "Sign in required",
      helpGateText: "Please sign in to your Kala Nidhi account to use the guided help assistant.",
      helpWelcome: "Ask how to add a product, capture a photo, switch language, or browse the buyer catalogue.",
      helpPlaceholder: "Type a question...",
      helpSend: "Ask",
      helpBoundary: "Advice-only assistant: provides guidance only and never creates, edits, or deletes your data.",
      helpNoMatch:
        "I can help with adding a product, taking or uploading photos, switching English/Hindi, MyMemory translation, voice dictation, and browsing the buyer catalogue. Try one of the quick topics above.",
      helpTopics: [
        {
          id: "add-product",
          label: "Add a product",
          keywords: ["add", "product", "listing", "create", "catalogue", "price", "save"],
          answer:
            "Open the Artisan Workspace (artisandashboard.html), enter your product name, description (at least 10 characters), price in ₹, and category. Attach a photo via camera or file upload, then select Save Product."
        },
        {
          id: "photo-camera",
          label: "Camera & photo upload",
          keywords: ["camera", "photo", "image", "upload", "picture", "jpg", "png"],
          answer:
            "In the Artisan Workspace, click Open Camera to take a photo directly (requires HTTPS or localhost permission), or use Choose Photo File to upload a JPEG, PNG, or WebP image up to 5 MB."
        },
        {
          id: "language",
          label: "English / Hindi & Translation",
          keywords: ["hindi", "english", "language", "translate", "mymemory", "bilingual"],
          answer:
            "Use the हिंदी / EN button in the top bar to switch interface language. You can also click Translate on product fields or buyer cards to request MyMemory translation assistance."
        },
        {
          id: "voice",
          label: "Voice dictation",
          keywords: ["voice", "speech", "mic", "microphone", "speak", "dictate", "read"],
          answer:
            "Click Voice Input next to the product name or description field to dictate in English (en-IN) or Hindi (hi-IN) on supported browsers. Typing is always available as a fallback."
        },
        {
          id: "scope",
          label: "Buyer & Store privacy",
          keywords: ["buyer", "store", "privacy", "checkout", "payment", "order", "role"],
          answer:
            "Kala Nidhi is a digital craft cataloguing platform. Buyers can browse published listings and public artisan display names only — private emails are never shared. Online checkout and payments are outside the current scope."
        }
      ]
    },
    hi: {
      setupBanner:
        "Supabase बैकएंड अभी कनेक्ट नहीं है। लाइव साइन-इन, कैटलॉग सहेजने और फ़ोटो अपलोड के लिए supabase-config.js में अपना पब्लिक Project URL और Publishable/Anon Key जोड़ें।",
      signedInAs: "लॉग इन:",
      logout: "साइन आउट",
      login: "लॉग इन",
      signup: "साइन अप",
      loading: "कैटलॉग लोड हो रहा है...",
      emptyCatalogue: "अभी कोई प्रकाशित हस्तनिर्मित उत्पाद उपलब्ध नहीं है।",
      emptyArtisanProducts: "आपने अभी तक कोई उत्पाद नहीं जोड़ा है। अपना पहला कैटलॉग आइटम बनाने के लिए फ़ॉर्म भरें।",
      pricePrefix: "₹",
      byArtisan: "कारीगर",
      categoryLabel: "श्रेणी",
      materialLabel: "सामग्री",
      dimensionsLabel: "आकार / माप",
      translateBtn: "अंग्रेज़ी में अनुवाद करें",
      translateLoading: "अनुवाद हो रहा है...",
      translateDisclaimer: "MyMemory स्वचालित अनुवाद — कृपया शिल्प शब्दों की सटीकता जांच लें।",
      translateFallback: "अनुवाद सेवा अभी उपलब्ध नहीं है या सीमा पूरी हो गई है। मूल पाठ दिखाया जा रहा है।",
      readAloud: "सुनें",
      stopReading: "रोकें",
      voiceDictate: "बोलकर लिखें",
      voiceListening: "सुन रहा है...",
      voiceUnsupported: "इस ब्राउज़र में वॉइस डिक्टेशन उपलब्ध नहीं है। कृपया कीबोर्ड से लिखें।",
      voicePermissionDenied: "माइक्रोफ़ोन की अनुमति नहीं मिली। आप सामान्य रूप से टाइप कर सकते हैं।",
      cameraUnsupported: "कैमरा उपयोग के लिए HTTPS (या localhost) और ब्राउज़र समर्थन आवश्यक है। कृपया फ़ाइल अपलोड का उपयोग करें।",
      cameraDenied: "कैमरे की अनुमति नहीं मिली या कैमरा उपलब्ध नहीं है। कृपया अपने डिवाइस से फ़ोटो चुनें।",
      cameraCaptured: "कैमरे से फ़ोटो ली गई है और अपलोड के लिए तैयार है।",
      invalidImageType: "केवल JPEG, PNG, या WebP फ़ोटो की अनुमति है।",
      invalidImageSize: "फ़ोटो का आकार 5 MB या उससे कम होना चाहिए।",
      invalidTitle: "उत्पाद का नाम 2 से 140 अक्षरों के बीच होना चाहिए।",
      invalidDescription: "विवरण कम से कम 10 और अधिकतम 2000 अक्षरों का होना चाहिए।",
      invalidPrice: "सही गैर-ऋणात्मक मूल्य दर्ज करें (₹0 से ₹1,00,00,000)।",
      invalidEmail: "सही ईमेल पता दर्ज करें।",
      invalidPassword: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
      invalidDisplayName: "नाम 2 से 100 अक्षरों के बीच होना चाहिए।",
      saveSuccess: "उत्पाद आपके कैटलॉग में सहेजा गया।",
      updateSuccess: "उत्पाद अपडेट हो गया।",
      deleteSuccess: "उत्पाद आपके कैटलॉग से हटाया गया।",
      deleteConfirm: "क्या आप इस उत्पाद को कैटलॉग से हटाना चाहते हैं? यह वापस नहीं आएगा।",
      editBtn: "संपादित करें",
      deleteBtn: "हटाएं",
      viewStoreBtn: "स्टोर देखें",
      guardSignInNeeded: "अपना उत्पाद कैटलॉग प्रबंधित करने के लिए कृपया कारीगर खाते से लॉग इन करें।",
      guardArtisanOnly: "यह कार्यक्षेत्र केवल कारीगर खातों के लिए है। आप खरीदार के रूप में लॉग इन हैं।",
      helpTitle: "सहायता चाहिए?",
      helpFab: "सहायता चाहिए?",
      helpGateTitle: "लॉग इन आवश्यक है",
      helpGateText: "सहायता मार्गदर्शक का उपयोग करने के लिए कृपया अपने कला निधि खाते में लॉग इन करें।",
      helpWelcome: "उत्पाद जोड़ने, फ़ोटो लेने, भाषा बदलने या खरीदार कैटलॉग देखने के बारे में पूछें।",
      helpPlaceholder: "अपना प्रश्न लिखें...",
      helpSend: "पूछें",
      helpBoundary: "केवल मार्गदर्शन सहायक: यह केवल सलाह देता है और आपके डेटा में कोई बदलाव नहीं करता।",
      helpNoMatch:
        "मैं उत्पाद जोड़ने, कैमरा/फ़ोटो अपलोड, अंग्रेज़ी/हिंदी भाषा, MyMemory अनुवाद, बोलकर लिखने और खरीदार कैटलॉग के बारे में मार्गदर्शन कर सकता हूँ। ऊपर दिए गए विषय चुनें।",
      helpTopics: [
        {
          id: "add-product",
          label: "उत्पाद कैसे जोड़ें",
          keywords: ["उत्पाद", "जोड़", "कैटलॉग", "कीमत", "मूल्य", "add", "product"],
          answer:
            "कारीगर कार्यक्षेत्र (artisandashboard.html) खोलें, उत्पाद का नाम, विवरण (कम से कम 10 अक्षर), मूल्य (₹ में) और श्रेणी भरें। कैमरा या फ़ाइल से फ़ोटो जोड़ें और सहेजें चुनें।"
        },
        {
          id: "photo-camera",
          label: "कैमरा और फ़ोटो अपलोड",
          keywords: ["कैमरा", "फ़ोटो", "फोटो", "अपलोड", "तस्वीर", "camera", "photo"],
          answer:
            "कारीगर कार्यक्षेत्र में सीधे फ़ोटो लेने के लिए 'कैमरा खोलें' दबाएँ (HTTPS या localhost आवश्यक), या डिवाइस से 5 MB तक की JPEG/PNG/WebP फ़ोटो चुनें।"
        },
        {
          id: "language",
          label: "भाषा और अनुवाद",
          keywords: ["हिंदी", "अंग्रेज़ी", "भाषा", "अनुवाद", "hindi", "english", "translate"],
          answer:
            "ऊपरी बार में 'EN / हिंदी' बटन से भाषा बदलें। उत्पाद विवरण के लिए MyMemory अनुवाद बटन का उपयोग किया जा सकता है।"
        },
        {
          id: "voice",
          label: "बोलकर लिखें",
          keywords: ["आवाज़", "बोलकर", "माइक", "voice", "speech", "mic"],
          answer:
            "समर्थित ब्राउज़र में उत्पाद नाम या विवरण के पास 'बोलकर लिखें' बटन दबाकर हिंदी (hi-IN) या अंग्रेज़ी (en-IN) में बोल सकते हैं।"
        },
        {
          id: "scope",
          label: "खरीदार और गोपनीयता",
          keywords: ["खरीदार", "स्टोर", "गोपनीयता", "भुगतान", "buyer", "privacy"],
          answer:
            "कला निधि एक डिजिटल शिल्प कैटलॉग ऐप है। खरीदार केवल प्रकाशित उत्पाद और कारीगर का सार्वजनिक नाम देख सकते हैं — निजी ईमेल साझा नहीं होता। ऑनलाइन भुगतान वर्तमान संस्करण में शामिल नहीं है।"
        }
      ]
    }
  };

  function t(key) {
    const dict = STRINGS[STATE.lang] || STRINGS.en;
    return dict[key] !== undefined ? dict[key] : STRINGS.en[key];
  }

  /* ------------------------------------------------------------------------
   * Utilities: Language, DOM Helpers, Safe Text Rendering
   * ---------------------------------------------------------------------- */
  function detectLanguage() {
    const htmlLang = (document.documentElement.lang || "").toLowerCase();
    if (htmlLang.startsWith("hi")) {
      STATE.lang = "hi";
      try {
        localStorage.setItem("kala_nidhi_lang", "hi");
      } catch (_) {}
      return;
    }
    const page = document.body.dataset.page || "";
    const pairedEnglishPages = ["index", "login", "signup"];
    if (pairedEnglishPages.includes(page)) {
      STATE.lang = "en";
      try {
        localStorage.setItem("kala_nidhi_lang", "en");
      } catch (_) {}
      return;
    }
    try {
      const saved = localStorage.getItem("kala_nidhi_lang");
      if (saved === "hi" || saved === "en") {
        STATE.lang = saved;
        document.documentElement.lang = saved;
        return;
      }
    } catch (_) {}
    STATE.lang = "en";
  }

  function formatINR(amount) {
    const num = Number(amount);
    if (!Number.isFinite(num)) return t("pricePrefix") + "0";
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
      }).format(num);
    } catch (_) {
      return t("pricePrefix") + num.toFixed(2);
    }
  }

  function showAlert(el, type, message) {
    if (!el) return;
    el.className = "alert alert-" + type;
    el.textContent = message;
  }

  function hideAlert(el) {
    if (!el) return;
    el.className = "alert hidden";
    el.textContent = "";
  }

  function clearChildren(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
  }

  function validateProductInput(data) {
    const errors = {};
    const title = String(data.title || "").trim();
    const description = String(data.description || "").trim();
    const price = Number(data.price);

    if (title.length < 2 || title.length > 140) {
      errors.title = t("invalidTitle");
    }
    if (description.length < 10 || description.length > 2000) {
      errors.description = t("invalidDescription");
    }
    if (!Number.isFinite(price) || price < 0 || price > 10000000) {
      errors.price = t("invalidPrice");
    }
    return errors;
  }

  function validateImageFile(file) {
    if (!file) return { valid: true };
    if (!CONFIG.ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return { valid: false, message: t("invalidImageType") };
    }
    if (file.size <= 0 || file.size > CONFIG.MAX_IMAGE_BYTES) {
      return { valid: false, message: t("invalidImageSize") };
    }
    return { valid: true };
  }

  /* ------------------------------------------------------------------------
   * 1. Centralized Supabase Client Initialization
   * ---------------------------------------------------------------------- */
  function initSupabaseClient() {
    if (window.KALA_NIDHI_CONFIG && typeof window.KALA_NIDHI_CONFIG === "object") {
      Object.assign(CONFIG, window.KALA_NIDHI_CONFIG);
    }
    const url = String(CONFIG.SUPABASE_URL || "").trim();
    const key = String(CONFIG.SUPABASE_ANON_KEY || "").trim();
    const isPlaceholder =
      !url ||
      !key ||
      url.includes("YOUR_PROJECT_REF") ||
      key.includes("YOUR_SUPABASE_PUBLISHABLE");

    if (!isPlaceholder && window.supabase && typeof window.supabase.createClient === "function") {
      STATE.supabase = window.supabase.createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      });
      STATE.configured = true;
    } else {
      STATE.supabase = null;
      STATE.configured = false;
    }

    const banner = document.getElementById("supabase-config-banner");
    if (banner) {
      if (!STATE.configured) {
        banner.classList.remove("hidden");
        const msg = banner.querySelector("[data-banner-text]");
        if (msg) msg.textContent = t("setupBanner");
      } else {
        banner.classList.add("hidden");
      }
    }
  }

  /* ------------------------------------------------------------------------
   * 2. Authentication & Profile State
   * ---------------------------------------------------------------------- */
  async function loadSessionAndProfile() {
    if (!STATE.configured || !STATE.supabase) {
      STATE.session = null;
      STATE.profile = null;
      updateHeaderAuthUI();
      return;
    }

    try {
      const { data, error } = await STATE.supabase.auth.getSession();
      if (error || !data || !data.session) {
        STATE.session = null;
        STATE.profile = null;
      } else {
        STATE.session = data.session;
        const { data: profileRow } = await STATE.supabase
          .from("profiles")
          .select("id, display_name, role, preferred_language, craft_specialty, village_or_city, state_region, bio")
          .eq("id", STATE.session.user.id)
          .maybeSingle();
        const meta = (STATE.session.user && STATE.session.user.user_metadata) || {};
        STATE.profile = profileRow || {
          id: STATE.session.user.id,
          display_name: meta.display_name || STATE.session.user.email || "User",
          role: meta.role === "artisan" ? "artisan" : "buyer",
          preferred_language: meta.preferred_language || STATE.lang,
          craft_specialty: meta.craft_specialty || "",
          village_or_city: meta.village_or_city || "",
          state_region: meta.state_region || ""
        };
      }
    } catch (_) {
      STATE.session = null;
      STATE.profile = null;
    }

    updateHeaderAuthUI();
  }

  function updateHeaderAuthUI() {
    const authSlot = document.getElementById("header-auth-slot");
    if (!authSlot) return;
    clearChildren(authSlot);

    if (STATE.session && STATE.profile) {
      const userLabel = document.createElement("span");
      userLabel.className = "badge badge-category";
      userLabel.textContent = STATE.profile.display_name + " (" + STATE.profile.role + ")";
      authSlot.appendChild(userLabel);

      const logoutBtn = document.createElement("button");
      logoutBtn.type = "button";
      logoutBtn.className = "btn btn-secondary btn-sm";
      logoutBtn.textContent = t("logout");
      logoutBtn.addEventListener("click", handleLogout);
      authSlot.appendChild(logoutBtn);
    } else {
      const loginHref = STATE.lang === "hi" ? "login_hindi.html" : "login.html";
      const loginLink = document.createElement("a");
      loginLink.href = loginHref;
      loginLink.className = "btn btn-primary btn-sm";
      loginLink.textContent = t("login");
      authSlot.appendChild(loginLink);
    }
  }

  async function handleLogout() {
    if (STATE.configured && STATE.supabase) {
      await STATE.supabase.auth.signOut();
    }
    STATE.session = null;
    STATE.profile = null;
    window.location.href = STATE.lang === "hi" ? "indexhindi.html" : "index.html";
  }

  /* ------------------------------------------------------------------------
   * 3. MyMemory API Translation (with rate-limit & offline fallbacks)
   * ---------------------------------------------------------------------- */
  async function translateWithMyMemory(text, sourceLang, targetLang) {
    const trimmed = String(text || "").trim();
    if (!trimmed) {
      return { ok: false, translatedText: "", fallback: true, notice: t("translateFallback") };
    }
    const pair = sourceLang + "|" + targetLang;
    const clipped = trimmed.slice(0, 480);
    const url =
      CONFIG.MYMEMORY_ENDPOINT +
      "?q=" +
      encodeURIComponent(clipped) +
      "&langpair=" +
      encodeURIComponent(pair);

    try {
      const response = await fetch(url, { method: "GET" });
      if (!response.ok) {
        return { ok: false, translatedText: trimmed, fallback: true, notice: t("translateFallback") };
      }
      const payload = await response.json();
      const translated = payload && payload.responseData ? payload.responseData.translatedText : "";
      const status = Number(payload && payload.responseStatus);

      if (
        !translated ||
        status !== 200 ||
        String(translated).toUpperCase().includes("MYMEMORY WARNING")
      ) {
        return { ok: false, translatedText: trimmed, fallback: true, notice: t("translateFallback") };
      }
      return {
        ok: true,
        translatedText: translated,
        fallback: false,
        notice: t("translateDisclaimer")
      };
    } catch (_) {
      return { ok: false, translatedText: trimmed, fallback: true, notice: t("translateFallback") };
    }
  }

  /* ------------------------------------------------------------------------
   * 4. Web Speech API: Voice-to-Text Dictation & Read-Aloud
   * ---------------------------------------------------------------------- */
  function isSpeechRecognitionSupported() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function attachVoiceDictation(buttonEl, targetInputEl, statusEl) {
    if (!buttonEl || !targetInputEl) return;

    if (!isSpeechRecognitionSupported()) {
      buttonEl.disabled = true;
      buttonEl.title = t("voiceUnsupported");
      if (statusEl) {
        statusEl.textContent = t("voiceUnsupported");
      }
      return;
    }

    buttonEl.addEventListener("click", function () {
      if (STATE.recognition && STATE.activeVoiceButton === buttonEl) {
        STATE.recognition.stop();
        return;
      }
      if (STATE.recognition) {
        STATE.recognition.stop();
      }

      const RecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new RecognitionCtor();
      recognition.lang = STATE.lang === "hi" ? "hi-IN" : "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      STATE.recognition = recognition;
      STATE.activeVoiceButton = buttonEl;
      buttonEl.setAttribute("aria-pressed", "true");
      buttonEl.textContent = t("voiceListening");
      if (statusEl) statusEl.textContent = t("voiceListening");

      recognition.onresult = function (event) {
        const transcript =
          event.results && event.results[0] && event.results[0][0]
            ? event.results[0][0].transcript
            : "";
        if (transcript) {
          const existing = targetInputEl.value.trim();
          targetInputEl.value = existing ? existing + " " + transcript : transcript;
          targetInputEl.dispatchEvent(new Event("input", { bubbles: true }));
        }
      };

      recognition.onerror = function (event) {
        if (statusEl) {
          statusEl.textContent =
            event.error === "not-allowed" ? t("voicePermissionDenied") : t("voiceUnsupported");
        }
      };

      recognition.onend = function () {
        buttonEl.setAttribute("aria-pressed", "false");
        buttonEl.textContent = t("voiceDictate");
        STATE.recognition = null;
        STATE.activeVoiceButton = null;
      };

      try {
        recognition.start();
      } catch (_) {
        buttonEl.setAttribute("aria-pressed", "false");
        buttonEl.textContent = t("voiceDictate");
      }
    });
  }

  function speakText(text, langCode) {
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      return false;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text || ""));
    utterance.lang = langCode === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utterance);
    return true;
  }

  /* ------------------------------------------------------------------------
   * 5. Camera Capture (MediaDevices.getUserMedia) + File Upload Fallback
   * ---------------------------------------------------------------------- */
  function stopActiveCamera() {
    if (STATE.activeStream) {
      STATE.activeStream.getTracks().forEach(function (track) {
        track.stop();
      });
      STATE.activeStream = null;
    }
    const videoBox = document.getElementById("camera-preview-box");
    const videoEl = document.getElementById("camera-video");
    const captureBtn = document.getElementById("capture-photo-btn");
    const closeBtn = document.getElementById("close-camera-btn");
    if (videoEl) videoEl.srcObject = null;
    if (videoBox) videoBox.classList.add("hidden");
    if (captureBtn) captureBtn.classList.add("hidden");
    if (closeBtn) closeBtn.classList.add("hidden");
  }

  function initCameraControls() {
    const openBtn = document.getElementById("open-camera-btn");
    const captureBtn = document.getElementById("capture-photo-btn");
    const closeBtn = document.getElementById("close-camera-btn");
    const fileInput = document.getElementById("product-image-file");
    const videoBox = document.getElementById("camera-preview-box");
    const videoEl = document.getElementById("camera-video");
    const statusEl = document.getElementById("camera-status");
    const previewWrap = document.getElementById("image-preview-wrap");
    const previewImg = document.getElementById("image-preview-thumb");
    const previewName = document.getElementById("image-preview-name");

    if (!openBtn || !fileInput) return;

    function showPreview(blobOrFile, label) {
      if (!previewWrap || !previewImg) return;
      const objUrl = URL.createObjectURL(blobOrFile);
      previewImg.src = objUrl;
      previewImg.onload = function () {
        URL.revokeObjectURL(objUrl);
      };
      if (previewName) previewName.textContent = label;
      previewWrap.classList.remove("hidden");
    }

    fileInput.addEventListener("change", function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const check = validateImageFile(file);
      if (!check.valid) {
        if (statusEl) showAlert(statusEl, "error", check.message);
        fileInput.value = "";
        return;
      }
      STATE.capturedBlob = null;
      STATE.capturedFileName = null;
      if (statusEl) hideAlert(statusEl);
      showPreview(file, file.name + " (" + Math.round(file.size / 1024) + " KB)");
    });

    openBtn.addEventListener("click", async function () {
      const canUseCamera =
        window.isSecureContext &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function";

      if (!canUseCamera) {
        if (statusEl) showAlert(statusEl, "warn", t("cameraUnsupported"));
        return;
      }

      try {
        stopActiveCamera();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false
        });
        STATE.activeStream = stream;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play();
        }
        if (videoBox) videoBox.classList.remove("hidden");
        if (captureBtn) captureBtn.classList.remove("hidden");
        if (closeBtn) closeBtn.classList.remove("hidden");
        if (statusEl) hideAlert(statusEl);
      } catch (_) {
        stopActiveCamera();
        if (statusEl) showAlert(statusEl, "warn", t("cameraDenied"));
      }
    });

    if (captureBtn) {
      captureBtn.addEventListener("click", function () {
        if (!videoEl || !STATE.activeStream) return;
        const canvas = document.createElement("canvas");
        const width = videoEl.videoWidth || 800;
        const height = videoEl.videoHeight || 600;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(videoEl, 0, 0, width, height);

        canvas.toBlob(
          function (blob) {
            stopActiveCamera();
            if (!blob) return;
            const check = validateImageFile(blob);
            if (!check.valid) {
              if (statusEl) showAlert(statusEl, "error", check.message);
              return;
            }
            STATE.capturedBlob = blob;
            STATE.capturedFileName = "camera-" + Date.now() + ".jpg";
            fileInput.value = "";
            showPreview(blob, STATE.capturedFileName + " (" + Math.round(blob.size / 1024) + " KB)");
            if (statusEl) showAlert(statusEl, "success", t("cameraCaptured"));
          },
          "image/jpeg",
          0.85
        );
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", stopActiveCamera);
    }

    window.addEventListener("beforeunload", stopActiveCamera);
  }

  /* ------------------------------------------------------------------------
   * 6. Safe Product Card Renderer (Zero unsafe innerHTML)
   * ---------------------------------------------------------------------- */
  function createProductCard(product, options) {
    const opts = options || {};
    const card = document.createElement("article");
    card.className = "product-card";

    const media = document.createElement("div");
    media.className = "product-media";

    if (product.image_url) {
      const img = document.createElement("img");
      img.src = product.image_url;
      img.alt = product.title || "Handmade craft product";
      img.loading = "lazy";
      img.addEventListener("error", function () {
        clearChildren(media);
        const fallback = document.createElement("div");
        fallback.className = "product-placeholder";
        fallback.textContent = product.category || "Handicraft";
        media.appendChild(fallback);
      });
      media.appendChild(img);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "product-placeholder";
      placeholder.textContent = product.category || "Handicraft";
      media.appendChild(placeholder);
    }
    card.appendChild(media);

    const body = document.createElement("div");
    body.className = "product-body";

    const metaRow = document.createElement("div");
    metaRow.className = "product-meta-row";

    const catBadge = document.createElement("span");
    catBadge.className = "badge badge-category";
    catBadge.textContent = product.category || "Handicraft";
    metaRow.appendChild(catBadge);

    if (opts.showStatus && product.status) {
      const stBadge = document.createElement("span");
      stBadge.className = "badge badge-" + product.status;
      stBadge.textContent = product.status;
      metaRow.appendChild(stBadge);
    }

    const priceEl = document.createElement("span");
    priceEl.className = "product-price";
    priceEl.textContent = formatINR(product.price);
    metaRow.appendChild(priceEl);
    body.appendChild(metaRow);

    const titleEl = document.createElement("h3");
    titleEl.textContent = product.title || "";
    body.appendChild(titleEl);

    const descEl = document.createElement("p");
    descEl.className = "product-description";
    descEl.textContent = product.description || "";
    body.appendChild(descEl);

    if (product.material || product.dimensions) {
      const details = document.createElement("p");
      details.className = "form-hint";
      const parts = [];
      if (product.material) parts.push(t("materialLabel") + ": " + product.material);
      if (product.dimensions) parts.push(t("dimensionsLabel") + ": " + product.dimensions);
      details.textContent = parts.join(" • ");
      body.appendChild(details);
    }

    const translateNote = document.createElement("p");
    translateNote.className = "form-hint hidden";
    body.appendChild(translateNote);

    if (product.artisan_name) {
      const artisanBox = document.createElement("div");
      artisanBox.className = "product-artisan";
      const locParts = [product.artisan_village_or_city, product.artisan_state_region].filter(Boolean);
      const locText = locParts.length ? " • " + locParts.join(", ") : "";
      artisanBox.textContent = t("byArtisan") + ": " + product.artisan_name + locText;
      body.appendChild(artisanBox);
    }

    card.appendChild(body);

    const actions = document.createElement("div");
    actions.className = "product-actions";

    if (opts.allowTranslate) {
      const trBtn = document.createElement("button");
      trBtn.type = "button";
      trBtn.className = "btn btn-secondary btn-sm";
      trBtn.textContent = t("translateBtn");
      trBtn.addEventListener("click", async function () {
        trBtn.disabled = true;
        trBtn.textContent = t("translateLoading");
        const src = product.language_code === "hi" ? "hi" : "en";
        const dst = src === "hi" ? "en" : "hi";
        const [titleRes, descRes] = await Promise.all([
          translateWithMyMemory(product.title, src, dst),
          translateWithMyMemory(product.description, src, dst)
        ]);
        if (titleRes.ok) titleEl.textContent = titleRes.translatedText;
        if (descRes.ok) descEl.textContent = descRes.translatedText;
        translateNote.textContent = descRes.notice;
        translateNote.classList.remove("hidden");
        trBtn.disabled = false;
        trBtn.textContent = t("translateBtn");
      });
      actions.appendChild(trBtn);
    }

    if (opts.allowReadAloud && "speechSynthesis" in window) {
      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.className = "btn btn-secondary btn-sm";
      speakBtn.textContent = t("readAloud");
      speakBtn.addEventListener("click", function () {
        speakText(titleEl.textContent + ". " + descEl.textContent, STATE.lang);
      });
      actions.appendChild(speakBtn);
    }

    if (opts.showStoreLink && product.artisan_id) {
      const storeLink = document.createElement("a");
      storeLink.href = "artisan_store.html?artisan=" + encodeURIComponent(product.artisan_id);
      storeLink.className = "btn btn-teal btn-sm";
      storeLink.textContent = t("viewStoreBtn");
      actions.appendChild(storeLink);
    }

    if (opts.onEdit) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary btn-sm";
      editBtn.textContent = t("editBtn");
      editBtn.addEventListener("click", function () {
        opts.onEdit(product);
      });
      actions.appendChild(editBtn);
    }

    if (opts.onDelete) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger btn-sm";
      delBtn.textContent = t("deleteBtn");
      delBtn.addEventListener("click", function () {
        opts.onDelete(product);
      });
      actions.appendChild(delBtn);
    }

    if (actions.childNodes.length > 0) {
      card.appendChild(actions);
    }

    return card;
  }

  /* ------------------------------------------------------------------------
   * 7. Page Controllers: Auth, Artisan Dashboard, Store, Buyer
   * ---------------------------------------------------------------------- */
  function getAuthRedirectUrl(targetPage) {
    try {
      const base = window.location.origin + window.location.pathname.replace(/[^/]*$/, "");
      return base + (targetPage || "login.html");
    } catch (_) {
      return undefined;
    }
  }

  function initLoginPage() {
    const form = document.getElementById("login-form");
    const statusEl = document.getElementById("auth-status");
    if (!form || form.dataset.bound === "1") return;
    form.dataset.bound = "1";

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      hideAlert(statusEl);

      const email = form.email.value.trim();
      const password = form.password.value;

      if (!isValidEmail(email)) {
        showAlert(statusEl, "error", t("invalidEmail"));
        return;
      }
      if (!password || password.length < 6) {
        showAlert(statusEl, "error", t("invalidPassword"));
        return;
      }
      if (!STATE.configured || !STATE.supabase) {
        initSupabaseClient();
      }
      if (!STATE.configured || !STATE.supabase) {
        showAlert(
          statusEl,
          "warn",
          !window.supabase
            ? "Could not load the Supabase client library. Please check your internet connection and refresh."
            : t("setupBanner")
        );
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const origLabel = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = STATE.lang === "hi" ? "लॉग इन हो रहा है..." : "Signing in...";
      }

      try {
        const { data, error } = await STATE.supabase.auth.signInWithPassword({ email, password });
        if (error) {
          const msg = String(error.message || "Sign-in failed.");
          if (msg.toLowerCase().includes("email not confirmed")) {
            showAlert(
              statusEl,
              "warn",
              STATE.lang === "hi"
                ? "आपका ईमेल अभी सत्यापित नहीं हुआ है। कृपया इनबॉक्स जांचें या नीचे क्लिक करके सत्यापन लिंक फिर से भेजें।"
                : "Your email is not confirmed yet. Please check your inbox (and spam folder) or resend the confirmation email below."
            );
            const resendBtn = document.createElement("button");
            resendBtn.type = "button";
            resendBtn.className = "btn btn-secondary btn-sm";
            resendBtn.style.marginTop = "8px";
            resendBtn.style.display = "block";
            resendBtn.textContent = STATE.lang === "hi" ? "सत्यापन ईमेल फिर से भेजें" : "Resend Confirmation Email";
            resendBtn.addEventListener("click", async function () {
              resendBtn.disabled = true;
              try {
                const res = await STATE.supabase.auth.resend({
                  type: "signup",
                  email: email,
                  options: { emailRedirectTo: getAuthRedirectUrl("login.html") }
                });
                if (res && res.error) {
                  showAlert(statusEl, "error", res.error.message);
                } else {
                  showAlert(statusEl, "success", STATE.lang === "hi" ? "सत्यापन ईमेल फिर से भेज दिया गया है।" : "Confirmation email resent! Please check your inbox.");
                }
              } catch (e) {
                showAlert(statusEl, "error", e.message || "Could not resend email.");
              }
            });
            statusEl.appendChild(resendBtn);
          } else {
            showAlert(statusEl, "error", msg);
          }
          return;
        }
        await loadSessionAndProfile();
        const metaRole = data && data.user && data.user.user_metadata ? data.user.user_metadata.role : "";
        const role = (STATE.profile && STATE.profile.role) || (metaRole === "artisan" ? "artisan" : "buyer");
        window.location.href = role === "artisan" ? "artisandashboard.html" : "buyer.html";
      } catch (err) {
        showAlert(statusEl, "error", err.message || "Sign-in failed.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
      }
    });
  }

  function initSignupPage() {
    const form = document.getElementById("signup-form");
    const statusEl = document.getElementById("auth-status");
    if (!form || form.dataset.bound === "1") return;
    form.dataset.bound = "1";

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      hideAlert(statusEl);

      const displayName = form.display_name.value.trim();
      const email = form.email.value.trim();
      const password = form.password.value;
      const rawRole = form.role ? form.role.value : "buyer";
      const safeRole = rawRole === "artisan" ? "artisan" : "buyer";
      const craftSpecialty = form.craft_specialty ? form.craft_specialty.value.trim() : "";
      const villageOrCity = form.village_or_city ? form.village_or_city.value.trim() : "";
      const stateRegion = form.state_region ? form.state_region.value.trim() : "";

      if (displayName.length < 2 || displayName.length > 100) {
        showAlert(statusEl, "error", t("invalidDisplayName"));
        return;
      }
      if (!isValidEmail(email)) {
        showAlert(statusEl, "error", t("invalidEmail"));
        return;
      }
      if (!password || password.length < 6) {
        showAlert(statusEl, "error", t("invalidPassword"));
        return;
      }
      if (!STATE.configured || !STATE.supabase) {
        initSupabaseClient();
      }
      if (!STATE.configured || !STATE.supabase) {
        showAlert(
          statusEl,
          "warn",
          !window.supabase
            ? "Could not load the Supabase client library. Please check your internet connection and refresh."
            : t("setupBanner")
        );
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const origLabel = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = STATE.lang === "hi" ? "खाता बन रहा है..." : "Creating account...";
      }

      try {
        const { data, error } = await STATE.supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl("login.html"),
            data: {
              display_name: displayName,
              role: safeRole,
              preferred_language: STATE.lang,
              craft_specialty: craftSpecialty,
              village_or_city: villageOrCity,
              state_region: stateRegion
            }
          }
        });
        if (error) {
          showAlert(statusEl, "error", error.message);
          return;
        }
        if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          showAlert(
            statusEl,
            "warn",
            STATE.lang === "hi"
              ? "इस ईमेल से खाता पहले से मौजूद है। कृपया साइन इन करें।"
              : "An account with this email already exists. Please sign in instead."
          );
          return;
        }
        if (data && data.session) {
          await loadSessionAndProfile();
          window.location.href = safeRole === "artisan" ? "artisandashboard.html" : "buyer.html";
        } else {
          showAlert(
            statusEl,
            "success",
            STATE.lang === "hi"
              ? "खाता बन गया है! कृपया अपना ईमेल (और स्पैम फ़ोल्डर) जांचें और लिंक पर क्लिक करके सत्यापित करें, फिर साइन इन करें।"
              : "Account created! Please check your email (and spam folder) to confirm your account, then sign in."
          );
          form.reset();
        }
      } catch (err) {
        showAlert(statusEl, "error", err.message || "Registration failed.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel;
        }
      }
    });
  }

  async function initArtisanDashboard() {
    const guardBox = document.getElementById("dashboard-guard");
    const workspaceBox = document.getElementById("dashboard-workspace");
    const form = document.getElementById("product-form");
    const formStatus = document.getElementById("product-form-status");
    const listContainer = document.getElementById("artisan-product-list");
    const cancelEditBtn = document.getElementById("cancel-edit-btn");
    const translateFieldsBtn = document.getElementById("translate-fields-btn");
    const translateStatus = document.getElementById("translate-fields-status");

    initCameraControls();

    const titleVoiceBtn = document.getElementById("voice-title-btn");
    const descVoiceBtn = document.getElementById("voice-desc-btn");
    const voiceStatus = document.getElementById("voice-status");
    if (form) {
      attachVoiceDictation(titleVoiceBtn, form.title, voiceStatus);
      attachVoiceDictation(descVoiceBtn, form.description, voiceStatus);
    }

    if (translateFieldsBtn && form) {
      translateFieldsBtn.addEventListener("click", async function () {
        const src = form.language_code.value === "hi" ? "hi" : "en";
        const dst = src === "hi" ? "en" : "hi";
        translateFieldsBtn.disabled = true;
        translateFieldsBtn.textContent = t("translateLoading");

        const [titleRes, descRes] = await Promise.all([
          translateWithMyMemory(form.title.value, src, dst),
          translateWithMyMemory(form.description.value, src, dst)
        ]);
        if (titleRes.ok) form.title.value = titleRes.translatedText;
        if (descRes.ok) form.description.value = descRes.translatedText;
        if (titleRes.ok || descRes.ok) {
          form.language_code.value = dst;
        }
        if (translateStatus) {
          showAlert(translateStatus, titleRes.ok || descRes.ok ? "info" : "warn", descRes.notice);
        }
        translateFieldsBtn.disabled = false;
        translateFieldsBtn.textContent = t("translateBtn");
      });
    }

    // Auth & Role Guard
    if (!STATE.configured) {
      if (guardBox) {
        showAlert(guardBox, "warn", t("setupBanner"));
      }
      if (workspaceBox) workspaceBox.classList.remove("hidden");
    } else if (!STATE.session) {
      if (guardBox) {
        showAlert(guardBox, "warn", t("guardSignInNeeded"));
      }
      if (workspaceBox) workspaceBox.classList.add("hidden");
      return;
    } else if (!STATE.profile || STATE.profile.role !== "artisan") {
      if (guardBox) {
        showAlert(guardBox, "error", t("guardArtisanOnly"));
      }
      if (workspaceBox) workspaceBox.classList.add("hidden");
      return;
    } else {
      if (guardBox) hideAlert(guardBox);
      if (workspaceBox) workspaceBox.classList.remove("hidden");
    }

    async function loadArtisanProducts() {
      if (!listContainer) return;
      if (!STATE.configured || !STATE.supabase || !STATE.session) {
        clearChildren(listContainer);
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = t("emptyArtisanProducts");
        listContainer.appendChild(empty);
        return;
      }

      clearChildren(listContainer);
      const loading = document.createElement("p");
      loading.textContent = t("loading");
      listContainer.appendChild(loading);

      const { data, error } = await STATE.supabase
        .from("products")
        .select("*")
        .eq("artisan_id", STATE.session.user.id)
        .order("created_at", { ascending: false });

      clearChildren(listContainer);
      if (error) {
        const errBox = document.createElement("div");
        showAlert(errBox, "error", error.message);
        listContainer.appendChild(errBox);
        return;
      }

      STATE.artisanProducts = data || [];
      if (STATE.artisanProducts.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = t("emptyArtisanProducts");
        listContainer.appendChild(empty);
        return;
      }

      STATE.artisanProducts.forEach(function (item) {
        const card = createProductCard(item, {
          showStatus: true,
          allowReadAloud: true,
          onEdit: populateEditForm,
          onDelete: deleteProduct
        });
        listContainer.appendChild(card);
      });
    }

    function populateEditForm(product) {
      if (!form) return;
      STATE.editingProductId = product.id;
      form.title.value = product.title || "";
      form.description.value = product.description || "";
      form.price.value = product.price;
      form.category.value = product.category || "Handicraft";
      form.material.value = product.material || "";
      form.dimensions.value = product.dimensions || "";
      form.language_code.value = product.language_code || "en";
      form.status.value = product.status || "published";
      if (cancelEditBtn) cancelEditBtn.classList.remove("hidden");
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function resetEditState() {
      STATE.editingProductId = null;
      STATE.capturedBlob = null;
      STATE.capturedFileName = null;
      if (form) form.reset();
      if (cancelEditBtn) cancelEditBtn.classList.add("hidden");
      const previewWrap = document.getElementById("image-preview-wrap");
      if (previewWrap) previewWrap.classList.add("hidden");
    }

    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", resetEditState);
    }

    async function deleteProduct(product) {
      if (!window.confirm(t("deleteConfirm"))) return;
      if (!STATE.configured || !STATE.supabase || !STATE.session) return;

      const { error } = await STATE.supabase
        .from("products")
        .delete()
        .eq("id", product.id)
        .eq("artisan_id", STATE.session.user.id);

      if (error) {
        showAlert(formStatus, "error", error.message);
        return;
      }
      if (product.image_path) {
        await STATE.supabase.storage.from(CONFIG.STORAGE_BUCKET).remove([product.image_path]);
      }
      showAlert(formStatus, "success", t("deleteSuccess"));
      await loadArtisanProducts();
    }

    async function uploadProductImage(fileOrBlob, fileName, productId) {
      const mimeType = fileOrBlob.type || "image/jpeg";
      const safeName = String(fileName || "craft.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = STATE.session.user.id + "/" + Date.now() + "-" + safeName;

      const { error: uploadError } = await STATE.supabase.storage
        .from(CONFIG.STORAGE_BUCKET)
        .upload(storagePath, fileOrBlob, {
          contentType: mimeType,
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: pub } = STATE.supabase.storage
        .from(CONFIG.STORAGE_BUCKET)
        .getPublicUrl(storagePath);

      await STATE.supabase.from("product_media").insert({
        product_id: productId,
        owner_id: STATE.session.user.id,
        bucket_id: CONFIG.STORAGE_BUCKET,
        storage_path: storagePath,
        mime_type: mimeType,
        file_size_bytes: fileOrBlob.size
      });

      return {
        image_path: storagePath,
        image_url: pub ? pub.publicUrl : null
      };
    }

    if (form) {
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        hideAlert(formStatus);

        const payload = {
          title: form.title.value.trim(),
          description: form.description.value.trim(),
          price: Number(form.price.value),
          category: form.category.value,
          material: form.material.value.trim() || null,
          dimensions: form.dimensions.value.trim() || null,
          language_code: form.language_code.value === "hi" ? "hi" : "en",
          status: form.status.value || "published"
        };

        const validationErrors = validateProductInput(payload);
        const firstError = Object.values(validationErrors)[0];
        if (firstError) {
          showAlert(formStatus, "error", firstError);
          return;
        }

        const fileInput = document.getElementById("product-image-file");
        const selectedFile =
          STATE.capturedBlob || (fileInput && fileInput.files && fileInput.files[0]) || null;
        const selectedName =
          STATE.capturedFileName || (selectedFile && selectedFile.name) || "product.jpg";

        if (selectedFile) {
          const imgCheck = validateImageFile(selectedFile);
          if (!imgCheck.valid) {
            showAlert(formStatus, "error", imgCheck.message);
            return;
          }
        }

        if (!STATE.configured || !STATE.supabase || !STATE.session) {
          showAlert(formStatus, "warn", t("setupBanner"));
          return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
          let productId = STATE.editingProductId;

          if (productId) {
            const { error: updErr } = await STATE.supabase
              .from("products")
              .update(payload)
              .eq("id", productId)
              .eq("artisan_id", STATE.session.user.id);
            if (updErr) throw updErr;
          } else {
            const { data: inserted, error: insErr } = await STATE.supabase
              .from("products")
              .insert(Object.assign({ artisan_id: STATE.session.user.id }, payload))
              .select("id")
              .single();
            if (insErr) throw insErr;
            productId = inserted.id;
          }

          if (selectedFile && productId) {
            const uploaded = await uploadProductImage(selectedFile, selectedName, productId);
            await STATE.supabase
              .from("products")
              .update(uploaded)
              .eq("id", productId)
              .eq("artisan_id", STATE.session.user.id);
          }

          showAlert(
            formStatus,
            "success",
            STATE.editingProductId ? t("updateSuccess") : t("saveSuccess")
          );
          resetEditState();
          await loadArtisanProducts();
        } catch (err) {
          showAlert(formStatus, "error", err.message || "Could not save product.");
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }

    await loadArtisanProducts();
  }

  async function initBuyerCatalogue() {
    const grid = document.getElementById("buyer-product-grid");
    const searchInput = document.getElementById("buyer-search");
    const categorySelect = document.getElementById("buyer-category-filter");
    if (!grid) return;

    function renderList() {
      clearChildren(grid);
      const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
      const category = categorySelect ? categorySelect.value : "all";

      const filtered = STATE.buyerProducts.filter(function (item) {
        const matchCat = category === "all" || item.category === category;
        const haystack = [
          item.title,
          item.description,
          item.category,
          item.artisan_name,
          item.artisan_village_or_city
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return matchCat && (!query || haystack.includes(query));
      });

      if (filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = t("emptyCatalogue");
        grid.appendChild(empty);
        return;
      }

      filtered.forEach(function (item) {
        grid.appendChild(
          createProductCard(item, {
            allowTranslate: true,
            allowReadAloud: true,
            showStoreLink: true
          })
        );
      });
    }

    if (searchInput) searchInput.addEventListener("input", renderList);
    if (categorySelect) categorySelect.addEventListener("change", renderList);

    if (!STATE.configured || !STATE.supabase) {
      renderList();
      return;
    }

    clearChildren(grid);
    const loading = document.createElement("p");
    loading.textContent = t("loading");
    grid.appendChild(loading);

    const { data, error } = await STATE.supabase
      .from("public_catalogue_listings")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      clearChildren(grid);
      const errEl = document.createElement("div");
      showAlert(errEl, "error", error.message);
      grid.appendChild(errEl);
      return;
    }

    STATE.buyerProducts = data || [];
    renderList();
  }

  async function initArtisanStorePage() {
    const headerBox = document.getElementById("store-artisan-header");
    const grid = document.getElementById("store-product-grid");
    if (!grid) return;

    const params = new URLSearchParams(window.location.search);
    const artisanId = params.get("artisan") || (STATE.session ? STATE.session.user.id : null);

    if (!STATE.configured || !STATE.supabase) {
      clearChildren(grid);
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = t("setupBanner");
      grid.appendChild(empty);
      return;
    }

    if (!artisanId) {
      clearChildren(grid);
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = t("emptyCatalogue");
      grid.appendChild(empty);
      return;
    }

    const { data: artisanProfile } = await STATE.supabase
      .from("public_artisan_profiles")
      .select("*")
      .eq("id", artisanId)
      .maybeSingle();

    if (headerBox && artisanProfile) {
      clearChildren(headerBox);
      const nameEl = document.createElement("h1");
      nameEl.textContent = artisanProfile.display_name;
      headerBox.appendChild(nameEl);

      const meta = document.createElement("p");
      meta.className = "lead";
      meta.textContent = [
        artisanProfile.craft_specialty,
        artisanProfile.village_or_city,
        artisanProfile.state_region
      ]
        .filter(Boolean)
        .join(" • ");
      headerBox.appendChild(meta);

      if (artisanProfile.bio) {
        const bioEl = document.createElement("p");
        bioEl.textContent = artisanProfile.bio;
        headerBox.appendChild(bioEl);
      }
    }

    const { data: listings } = await STATE.supabase
      .from("public_catalogue_listings")
      .select("*")
      .eq("artisan_id", artisanId)
      .order("created_at", { ascending: false });

    clearChildren(grid);
    if (!listings || listings.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = t("emptyCatalogue");
      grid.appendChild(empty);
      return;
    }

    listings.forEach(function (item) {
      grid.appendChild(
        createProductCard(item, {
          allowTranslate: true,
          allowReadAloud: true
        })
      );
    });
  }

  /* ------------------------------------------------------------------------
   * 8. Sign-In-Gated, Strictly Advice-Only "Need Help?" Assistant Widget
   *    ZERO database reads, ZERO writes, ZERO mutations, ZERO external API keys.
   * ---------------------------------------------------------------------- */
  function matchHelpAnswer(question) {
    const q = String(question || "").trim().toLowerCase();
    const topics = t("helpTopics");
    for (let i = 0; i < topics.length; i += 1) {
      const topic = topics[i];
      if (topic.keywords.some(function (kw) { return q.includes(kw); })) {
        return topic.answer;
      }
    }
    return t("helpNoMatch");
  }

  function initHelpWidget() {
    if (document.getElementById("kala-nidhi-help-widget")) return;

    const root = document.createElement("div");
    root.id = "kala-nidhi-help-widget";
    root.className = "help-widget-root";

    const fab = document.createElement("button");
    fab.type = "button";
    fab.className = "help-fab";
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "kala-nidhi-help-panel");
    fab.textContent = t("helpFab");

    const panel = document.createElement("section");
    panel.id = "kala-nidhi-help-panel";
    panel.className = "help-panel hidden";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("helpTitle"));

    const header = document.createElement("div");
    header.className = "help-panel-header";
    const heading = document.createElement("h2");
    heading.textContent = t("helpTitle");
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "help-close-btn";
    closeBtn.setAttribute("aria-label", "Close help");
    closeBtn.textContent = "×";
    header.appendChild(heading);
    header.appendChild(closeBtn);

    const body = document.createElement("div");
    body.className = "help-panel-body";

    const footer = document.createElement("div");
    footer.className = "help-panel-footer";

    function appendMessage(role, text) {
      const msg = document.createElement("div");
      msg.className = "help-message help-message-" + role;
      msg.textContent = text;
      body.appendChild(msg);
      body.scrollTop = body.scrollHeight;
    }

    function renderWidgetContents() {
      clearChildren(body);
      clearChildren(footer);

      const isSignedIn = Boolean(STATE.session && STATE.session.user);

      if (!isSignedIn) {
        const gateCard = document.createElement("div");
        gateCard.className = "card";
        const gateTitle = document.createElement("h3");
        gateTitle.textContent = t("helpGateTitle");
        const gateText = document.createElement("p");
        gateText.textContent = t("helpGateText");
        const actions = document.createElement("div");
        actions.className = "btn-row";

        const loginLink = document.createElement("a");
        loginLink.href = STATE.lang === "hi" ? "login_hindi.html" : "login.html";
        loginLink.className = "btn btn-primary btn-sm";
        loginLink.textContent = t("login");

        const signupLink = document.createElement("a");
        signupLink.href = STATE.lang === "hi" ? "signup_hindi.html" : "signup.html";
        signupLink.className = "btn btn-secondary btn-sm";
        signupLink.textContent = t("signup");

        actions.appendChild(loginLink);
        actions.appendChild(signupLink);
        gateCard.appendChild(gateTitle);
        gateCard.appendChild(gateText);
        gateCard.appendChild(actions);
        body.appendChild(gateCard);

        const note = document.createElement("p");
        note.className = "help-boundary-note";
        note.textContent = t("helpBoundary");
        footer.appendChild(note);
        return;
      }

      appendMessage("assistant", t("helpWelcome"));

      const chipsWrap = document.createElement("div");
      chipsWrap.className = "help-quick-chips";
      t("helpTopics").forEach(function (topic) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "help-chip";
        chip.textContent = topic.label;
        chip.addEventListener("click", function () {
          appendMessage("user", topic.label);
          appendMessage("assistant", topic.answer);
        });
        chipsWrap.appendChild(chip);
      });
      body.appendChild(chipsWrap);

      const form = document.createElement("form");
      form.className = "help-form";
      const input = document.createElement("input");
      input.type = "text";
      input.className = "form-input";
      input.placeholder = t("helpPlaceholder");
      input.setAttribute("aria-label", t("helpPlaceholder"));

      const sendBtn = document.createElement("button");
      sendBtn.type = "submit";
      sendBtn.className = "btn btn-primary btn-sm";
      sendBtn.textContent = t("helpSend");

      form.appendChild(input);
      form.appendChild(sendBtn);
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        const q = input.value.trim();
        if (!q) return;
        appendMessage("user", q);
        appendMessage("assistant", matchHelpAnswer(q));
        input.value = "";
      });

      const note = document.createElement("p");
      note.className = "help-boundary-note";
      note.textContent = t("helpBoundary");

      footer.appendChild(form);
      footer.appendChild(note);
    }

    function togglePanel(forceOpen) {
      const willOpen = typeof forceOpen === "boolean" ? forceOpen : panel.classList.contains("hidden");
      if (willOpen) {
        renderWidgetContents();
        panel.classList.remove("hidden");
        fab.setAttribute("aria-expanded", "true");
      } else {
        panel.classList.add("hidden");
        fab.setAttribute("aria-expanded", "false");
      }
    }

    fab.addEventListener("click", function () {
      togglePanel();
    });
    closeBtn.addEventListener("click", function () {
      togglePanel(false);
    });

    panel.appendChild(header);
    panel.appendChild(body);
    panel.appendChild(footer);
    root.appendChild(panel);
    root.appendChild(fab);
    document.body.appendChild(root);
  }

  /* ------------------------------------------------------------------------
   * Language Switcher for Single-File Shared Pages (buyer, dashboard, store)
   * ---------------------------------------------------------------------- */
  function initDynamicLangToggle() {
    const toggleBtn = document.getElementById("dynamic-lang-toggle");
    if (!toggleBtn) return;

    function applyBilingualDataAttrs() {
      const elements = document.querySelectorAll("[data-en][data-hi]");
      elements.forEach(function (el) {
        const text = STATE.lang === "hi" ? el.getAttribute("data-hi") : el.getAttribute("data-en");
        if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
          el.placeholder = text;
        } else {
          el.textContent = text;
        }
      });
      toggleBtn.textContent = STATE.lang === "hi" ? "English" : "हिंदी";
    }

    applyBilingualDataAttrs();
    toggleBtn.addEventListener("click", function () {
      STATE.lang = STATE.lang === "hi" ? "en" : "hi";
      document.documentElement.lang = STATE.lang;
      try {
        localStorage.setItem("kala_nidhi_lang", STATE.lang);
      } catch (_) {}
      applyBilingualDataAttrs();
      updateHeaderAuthUI();
      const existingWidget = document.getElementById("kala-nidhi-help-widget");
      if (existingWidget) existingWidget.remove();
      initHelpWidget();
    });
  }

  /* ------------------------------------------------------------------------
   * App Bootstrap
   * ---------------------------------------------------------------------- */
  async function bootstrap() {
    STATE.page = document.body.dataset.page || "";
    detectLanguage();
    initSupabaseClient();
    initDynamicLangToggle();

    // Bind auth form handlers immediately so rapid form submissions never trigger a native page reload
    if (STATE.page === "login") initLoginPage();
    if (STATE.page === "signup") initSignupPage();

    await loadSessionAndProfile();
    initHelpWidget();

    if (STATE.page === "artisandashboard") await initArtisanDashboard();
    if (STATE.page === "buyer") await initBuyerCatalogue();
    if (STATE.page === "artisan_store") await initArtisanStorePage();
  }

  // Expose read-only helpers for automated QA testing without exposing secrets
  window.KalaNidhiApp = {
    validateProductInput: validateProductInput,
    validateImageFile: validateImageFile,
    translateWithMyMemory: translateWithMyMemory,
    matchHelpAnswer: matchHelpAnswer,
    isSpeechRecognitionSupported: isSpeechRecognitionSupported,
    getStateSummary: function () {
      return {
        configured: STATE.configured,
        lang: STATE.lang,
        page: STATE.page,
        signedIn: Boolean(STATE.session)
      };
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
