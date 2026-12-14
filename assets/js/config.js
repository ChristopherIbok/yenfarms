/* ==========================================================================
   Yen Farms Consult — site settings
   This is the ONLY file you need to edit to change prices, products,
   contact details or payment settings. Prices are in Naira (₦), whole numbers.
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
     Never put the SECRET key (sk_...) in this file.                        */
  paystackPublicKey: "",

  /* Set to true once the prices below are the real ones. Google then gets
     product + price data for search results. Keep false while prices are placeholders. */
  pricesConfirmed: false,

  /* ---- Delivery ------------------------------------------------------- */
  delivery: [
    { id: "pickup", label: "Pick up — No. 4 Utang Street, Uyo", fee: 0 },
    { id: "uyo",    label: "Delivery within Uyo",               fee: 1500 },
    { id: "akwa",   label: "Elsewhere in Akwa Ibom",            fee: 3500 },
    { id: "nigeria",label: "Outside Akwa Ibom (we confirm the fee on WhatsApp first)", fee: null },
  ],

  /* ---- Products ------------------------------------------------------
     !! PLACEHOLDER PRICES — replace with the client's real prices before
        the site goes live. Set "available: false" to show "Coming soon".  */
  products: [
    {
      id: "garri",
      name: "Premium Garri",
      division: "Foods & Processing",
      accent: "orange",
      image: "assets/img/p-garri",
      blurb: "Crisp, clean, well-fried garri from fresh cassava. Sieved twice, no sand, no grit.",
      variants: [ { id: "2kg", label: "2 kg bag", price: 4500 }, { id: "5kg", label: "5 kg bag", price: 10500 } ],
      available: true,
    },
    {
      id: "cassava-flour",
      name: "Cassava Flour",
      division: "Foods & Processing",
      accent: "orange",
      image: "assets/img/p-flour",
      blurb: "Fine, high-quality cassava flour for baking, swallow and food production. Gluten-free.",
      variants: [ { id: "1kg", label: "1 kg pack", price: 2500 }, { id: "5kg", label: "5 kg bag", price: 11000 } ],
      available: true,
    },
    {
      id: "dried-vegetables",
      name: "Dried Vegetables",
      division: "Foods & Processing",
      accent: "orange",
      image: "assets/img/p-vegetables",
      blurb: "Ugu, bitter leaf and other leafy greens, gently dried to keep colour and nutrients. Soak, cook, enjoy.",
      variants: [ { id: "100g", label: "100 g jar", price: 2500 }, { id: "250g", label: "250 g pouch", price: 5500 } ],
      available: true,
    },
    {
      id: "botanical-tea",
      name: "Botanical Tea",
      division: "Wellness & Nutrition",
      accent: "sprout",
      image: "assets/img/p-tea",
      blurb: "Caffeine-free herbal blends of hibiscus, lemongrass and garden botanicals.",
      variants: [ { id: "20bags", label: "Box of 20 tea bags", price: 3500 }, { id: "100g", label: "100 g loose leaf", price: 4500 } ],
      available: true,
    },
    {
      id: "organic-fertiliser",
      name: "Organic Fertilizer",
      division: "Agro Inputs",
      accent: "wheat",
      image: "assets/img/p-fertiliser",
      blurb: "Rich organic fertilizer for vegetables, gardens and farms. Builds healthy soil season after season.",
      variants: [ { id: "5kg", label: "5 kg pouch", price: 6000 }, { id: "25kg", label: "25 kg bag", price: 25000 } ],
      available: true,
    },
    {
      id: "moringa-powder",
      name: "Moringa Powder",
      division: "Wellness & Nutrition",
      accent: "sprout",
      image: "assets/img/p-moringa",
      blurb: "Pure, finely milled moringa leaf. Add a spoon to smoothies, pap, soups and sauces.",
      variants: [ { id: "200g", label: "200 g jar", price: 4000 }, { id: "500g", label: "500 g pouch", price: 9000 } ],
      available: true,
    },
  ],
};
