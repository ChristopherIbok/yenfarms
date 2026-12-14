/* ==========================================================================
   Yen Farms Consult — site settings
   Products, prices and delivery fees live in assets/data/catalog.json
   (shared with the order back-end, so prices can't be tampered with).
   ========================================================================== */

window.YEN_CONFIG = {
  business: {
    name: "Yen Farms Consult",
    phone: "+234 813 599 2891",
    whatsapp: "2348135992891",            // country code + number, no "+" or spaces
    email: "yenfarmsconsult@gmail.com",
    address: "No. 4 Utang Street, Uyo, Akwa Ibom State, Nigeria",
  },

  /* ---- Online payment (Paystack) --------------------------------------
     1. Create a free business account at https://paystack.com
     2. Settings → API Keys & Webhooks → copy the PUBLIC key (starts pk_live_)
     3. Paste it below. Leave it empty ("") and checkout falls back to
        "Order on WhatsApp" only, so the shop still works.
     Never put the SECRET key (sk_...) in this file. It goes in the back-end
     (Google Apps Script → Project settings → Script properties).            */
  paystackPublicKey: "",

  /* ---- Order back-end (Google Apps Script web app) ---------------------
     Paste the web app URL (https://script.google.com/macros/s/.../exec)
     from backend/SETUP.md. With it, every order and farmer sign-up is saved
     to the Google Sheet, payments are verified with Paystack, and you get an
     email for each one. Leave it empty and the site works as before
     (WhatsApp only, nothing saved).                                          */
  backendUrl: "",
};
