# Yen Farms Consult — website

A one-page static site with a working shop. It needs no server or database, so it can be hosted for free.

## What's on the page

- Hero, about and vision
- The five divisions
- **Shop:** the six Phase One products, with sizes, quantities, a cart and checkout
- Farm-to-table section
- Farmers Empowerment & Productivity Programme, with a sign-up form that sends to WhatsApp
- Contact details and a map

## How a customer buys

1. Add products to the cart. The cart is saved in their browser.
2. At checkout, enter name, phone, delivery option and address, then choose how to pay:
   - **Bank transfer** (we send account details when we confirm) or **pay on delivery/pickup**. The customer presses **Place order**; no WhatsApp is needed.
   - **Pay now online with Paystack** (card, transfer, USSD). This option appears once the Paystack key is added.
   - **Or order on WhatsApp.** This sends the whole order as a message to +234 813 599 2891.

Each order gets a reference such as `YF-20261214-AB12C`.

**Where website orders arrive:**
- If the Google Sheet back-end is set up, orders go to the sheet and to your email (see `backend/SETUP.md`).
- Otherwise they arrive in **Netlify → your site → Forms → "order"**. Farmer sign-ups appear under **"farmer"**.
- To get an email for each one: Netlify → Site configuration → Notifications → Emails and webhooks → Form submission notifications → Add email notification.
- **One-time step:** in Netlify go to **Forms** and click **Enable form detection**, then redeploy (Deploys → Trigger deploy). Until you do this, Netlify won't accept the forms.

## Before going live

Products, prices and delivery fees are in `assets/data/catalog.json`. Payment and back-end settings are in `assets/js/config.js`.

1. **Prices.** Every price in `catalog.json` is a placeholder. Replace them with the real prices, in whole Naira.
2. **Sizes.** Change the variants (for example 2 kg or 5 kg) to match what is actually packed. To hide a product's Add button, set `available: false` and it shows "Coming soon".
3. **Delivery fees.** Edit the `delivery` list. A fee of `null` means "we confirm the fee on WhatsApp".
4. **Paystack:**
   - Open a free business account at paystack.com. You pay only a fee per transaction (1.5% + ₦100 locally, with the ₦100 waived under ₦2,500 and the fee capped at ₦2,000; check Paystack's current pricing).
   - Complete Paystack's activation (business documents and bank account).
   - Copy the **public** key (`pk_live_…`) into `paystackPublicKey`. Never put the secret key (`sk_…`) in the site.
   - Until a key is added, checkout offers WhatsApp ordering only.
5. **Policies.** Paystack's activation review usually expects a refund/returns and delivery policy on the site. Send the wording and it will be added.

> The browser checks the order total. For extra safety, confirm each payment in the Paystack dashboard (amount and reference) before you dispatch the goods.

## Order back-end (saves orders, verifies payments, emails alerts)

See [backend/SETUP.md](backend/SETUP.md). It's a free Google Apps Script on a Google Sheet, which takes about 15 minutes to set up. Until `backendUrl` is set in `config.js`, the site keeps working as before (WhatsApp only, nothing saved).

## Free hosting (pick one)

**Netlify (easiest).**
1. Go to app.netlify.com/drop.
2. Drag the whole `website` folder onto the page. It is live on a `*.netlify.app` address in seconds.

**Cloudflare Pages or GitHub Pages.**
1. Upload this folder as the site root.
2. There is no build step and no build command.

**Domain:** the site is live at https://yenfarms.com on Netlify, which auto-deploys every push to `main`. `www` and the old `yenfarms.netlify.app` address both redirect there (`_redirects`), and Netlify renews the HTTPS certificate on its own.

If the domain ever changes, update the URLs in `index.html`, `sitemap.xml`, `robots.txt` and `_redirects`.

## Preview locally

```bash
python3 -m http.server 8770 --directory "/Users/cmo/Movies/Skill/Yen Farms Consult Logo/website"
```

Then open http://localhost:8770.

## Files

```
index.html             page content
assets/css/site.css    styles (brand palette, Poppins)
assets/js/config.js    contact details, Paystack public key, back-end URL
assets/data/catalog.json  products, prices, delivery fees  ← edit this (keep it valid JSON)
backend/Code.gs        order back-end (Google Apps Script) — see backend/SETUP.md
assets/js/site.js      shop, cart, checkout, menus
assets/img/            logos (SVG), photos (JPG + WebP), og-image, icons
```

The photos are AI-generated placeholders (Figma AI). Swap in real photos of the farm, factory and products as soon as you have them, keeping the same file names.

## SEO (search engines)

What's already in place:
- A keyword-focused title and description: garri, cassava flour, fertilizer, Uyo, Akwa Ibom.
- Open Graph and Twitter preview tags.
- Structured data: LocalBusiness/Organization, WebSite and FAQPage. Product and price data switches on when you set `pricesConfirmed: true` in `catalog.json`.
- A FAQ section aimed at real searches ("where to buy garri in Uyo", delivery, payment, bulk orders, the farmers programme).
- Product text in the HTML itself, image alt text and sizes, and a preloaded hero image.
- `sitemap.xml`, `robots.txt`, `site.webmanifest`, PNG icons and a branded `404.html`.

The site's address is set to **https://yenfarms.com/**. If you move it to a custom domain such as yenfarms.com, replace that URL everywhere in `index.html`, `sitemap.xml` and `robots.txt`.

Things only the business owner can do. These matter most for ranking:
1. **Google Business Profile** (business.google.com). This is the biggest factor for searches like "garri Uyo".
   - Add the address, phone, hours, photos, products and the website link.
   - Ask happy customers for Google reviews.
2. **Google Search Console** (search.google.com/search-console).
   - Add a URL-prefix property for the site address and verify it with the HTML-tag method. Send me the tag and I'll add it.
   - Submit `sitemap.xml`.
3. **Bing Webmaster Tools.** Import the site from Search Console.
4. **Social profiles.** Link Facebook, Instagram and the WhatsApp Business catalogue back to the site. Send me the profile URLs and I'll add them to the structured data (`sameAs`).
5. **Listings.** Get listed in Nigerian directories (VConnect, BusinessList.ng, Akwa Ibom business groups) with exactly the same name, address and phone as on the site.
6. **Photos.** Replace the AI placeholder photos with real ones, keeping the file names.
