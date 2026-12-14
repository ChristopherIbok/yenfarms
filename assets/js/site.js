/* Yen Farms Consult — site behaviour: navigation, shop, cart and checkout.
   Settings live in config.js; products, prices and delivery in assets/data/catalog.json. */
(async function () {
  "use strict";
  const CFG = window.YEN_CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const accentVar = { orange: "var(--orange)", sprout: "var(--sprout)", wheat: "var(--wheat)", leaf: "var(--leaf)" };

  /* ---------------- header & nav ---------------- */
  const header = $(".site-header");
  const onScroll = () => header.classList.toggle("solid", window.scrollY > 40);
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
  const menuBtn = $("[data-menu]");
  menuBtn.addEventListener("click", () => {
    const open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  $$("#nav a").forEach((a) => a.addEventListener("click", () => {
    document.body.classList.remove("menu-open"); menuBtn.setAttribute("aria-expanded", "false");
  }));
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* logo → back to the top of the page (works from any scroll position) */
  $$("[data-home]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    document.body.classList.remove("menu-open"); menuBtn.setAttribute("aria-expanded", "false");
    if (document.body.classList.contains("cart-open")) closeCart();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }));

  /* reveal on scroll */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12 });
    $$(".reveal").forEach((el) => io.observe(el));
  } else $$(".reveal").forEach((el) => el.classList.add("in"));

  /* toast */
  const toastEl = $("#toast"); let toastT;
  /* Open WhatsApp. Popups are blocked in many in-app browsers (Instagram, Facebook,
     embedded previews), and "noopener" hides whether it worked — so open without it,
     check the result, and fall back to opening WhatsApp in this tab. */
  function openWhatsApp(url) {
    let w = null;
    try { w = window.open(url, "_blank"); } catch (_) { w = null; }
    if (w) { try { w.opener = null; } catch (_) {} return true; }
    window.location.href = url;
    return false;
  }
  const toast = (msg) => { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 2400); };

  /* ---------------- back-end (Google Apps Script) ---------------- */
  // Plain-text POST = a "simple" request, so no CORS preflight (Apps Script can't answer one).
  function api(payload, timeoutMs = 15000) {
    if (!CFG.backendUrl) return Promise.resolve(null);
    const ctl = "AbortController" in window ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), timeoutMs);
    return fetch(CFG.backendUrl, {
      method: "POST", body: JSON.stringify(payload), keepalive: true, signal: ctl && ctl.signal,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
    }).then((r) => r.json()).catch(() => null).finally(() => t && clearTimeout(t));
  }

  /* ---------------- catalog ---------------- */
  const grid = $("#products");
  try {
    const cat = await fetch("assets/data/catalog.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw r; return r.json(); });
    CFG.products = cat.products; CFG.delivery = cat.delivery; CFG.pricesConfirmed = !!cat.pricesConfirmed;
  } catch (_) {
    CFG.products = []; CFG.delivery = [{ id: "pickup", label: "Pick up", fee: 0 }];
    grid.insertAdjacentHTML("beforebegin", `<p class="notice">The online shop couldn't load. Please order on <a href="https://wa.me/${CFG.business.whatsapp}">WhatsApp</a>.</p>`);
  }

  /* ---------------- products ---------------- */
  const findProduct = (pid) => CFG.products.find((p) => p.id === pid);
  const findVariant = (p, vid) => p && p.variants.find((v) => v.id === vid);

  function renderProducts(filter = "all") {
    grid.innerHTML = CFG.products
      .filter((p) => filter === "all" || p.division === filter)
      .map((p) => {
        const v0 = p.variants[0];
        const variants = p.variants.map((v, i) => `
          <label><input type="radio" name="v-${p.id}" value="${v.id}" ${i === 0 ? "checked" : ""} data-price="${v.price}">
          <span>${esc(v.label)}</span></label>`).join("");
        return `
        <article class="product ${p.available ? "" : "soon"}" style="--accent:${accentVar[p.accent] || "var(--leaf)"}" data-pid="${p.id}">
          <div class="media">
            <picture><source type="image/webp" srcset="${p.image}.webp"><img src="${p.image}.jpg" alt="${esc(p.name)}" loading="lazy" width="640" height="640"></picture>
            <span class="badge"><i></i>${esc(p.division)}</span>
          </div>
          <div class="body">
            <h3>${esc(p.name)}</h3>
            <p>${esc(p.blurb)}</p>
            <div class="variants" role="radiogroup" aria-label="Size for ${esc(p.name)}">${variants}</div>
            <div class="buy">
              <span class="price" data-price>${naira(v0.price)}</span>
              <span class="qty"><button type="button" data-step="-1" aria-label="Decrease quantity">−</button><input type="number" min="1" max="99" value="1" aria-label="Quantity" data-qty><button type="button" data-step="1" aria-label="Increase quantity">+</button></span>
            </div>
            <div class="add-row">
              ${p.available
                ? `<button class="btn btn-leaf" type="button" data-add>Add to cart</button>`
                : `<button class="btn btn-outline" type="button" disabled>Coming soon</button>`}
            </div>
          </div>
        </article>`;
      }).join("");
  }
  renderProducts();

  /* Product structured data for Google (only once real prices are confirmed in config.js) */
  if (CFG.pricesConfirmed) {
    const base = document.querySelector('link[rel="canonical"]').href;
    const ld = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Yen Farms Consult products",
      itemListElement: CFG.products.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product",
          name: p.name,
          description: p.blurb,
          image: new URL(p.image + ".jpg", base).href,
          category: p.division,
          brand: { "@type": "Brand", name: "Yen Farms" },
          offers: {
            "@type": "AggregateOffer",
            priceCurrency: "NGN",
            lowPrice: Math.min(...p.variants.map((v) => v.price)),
            highPrice: Math.max(...p.variants.map((v) => v.price)),
            offerCount: p.variants.length,
            availability: p.available ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
            seller: { "@id": base + "#business" },
          },
        },
      })),
    };
    const tag = document.createElement("script");
    tag.type = "application/ld+json"; tag.textContent = JSON.stringify(ld);
    document.head.appendChild(tag);
  }

  $$("[data-filter]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    renderProducts(b.dataset.filter);
  }));

  grid.addEventListener("change", (e) => {
    if (e.target.matches('input[type="radio"]')) {
      const card = e.target.closest(".product");
      $("[data-price]", card).textContent = naira(e.target.dataset.price);
    }
  });
  grid.addEventListener("click", (e) => {
    const card = e.target.closest(".product"); if (!card) return;
    const qty = $("[data-qty]", card);
    const step = e.target.closest("[data-step]");
    if (step) { qty.value = Math.min(99, Math.max(1, (parseInt(qty.value, 10) || 1) + Number(step.dataset.step))); return; }
    if (e.target.closest("[data-add]")) {
      const vid = $('input[type="radio"]:checked', card).value;
      addToCart(card.dataset.pid, vid, Math.max(1, parseInt(qty.value, 10) || 1));
      qty.value = 1;
    }
  });

  /* ---------------- cart state ---------------- */
  const KEY = "yenfarms-cart-v1";
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem(KEY)) || []; } catch (_) { cart = []; }
  cart = cart.filter((l) => findVariant(findProduct(l.pid), l.vid));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (_) {} updateCount(); };
  const lineInfo = (l) => { const p = findProduct(l.pid), v = findVariant(p, l.vid); return { p, v, total: v.price * l.qty }; };
  const subtotal = () => cart.reduce((s, l) => s + lineInfo(l).total, 0);
  const itemCount = () => cart.reduce((s, l) => s + l.qty, 0);
  function updateCount() { $$("[data-cart-count]").forEach((el) => (el.textContent = itemCount())); }
  updateCount();

  function addToCart(pid, vid, qty) {
    const ex = cart.find((l) => l.pid === pid && l.vid === vid);
    if (ex) ex.qty = Math.min(99, ex.qty + qty); else cart.push({ pid, vid, qty });
    save();
    const { p, v } = lineInfo({ pid, vid, qty });
    toast(`Added ${qty} × ${p.name} (${v.label})`);
    if (view === "cart" && isOpen()) renderCart();
  }

  /* ---------------- drawer ---------------- */
  const drawer = $("#cart"), body = $("#cart-body"), totals = $("#cart-totals");
  let view = "cart", lastFocus = null;
  const isOpen = () => document.body.classList.contains("cart-open");
  function openCart() {
    lastFocus = document.activeElement; view = "cart"; renderCart();
    document.body.classList.add("cart-open"); drawer.setAttribute("aria-hidden", "false");
    setTimeout(() => $(".icon-btn", drawer).focus(), 50);
  }
  function closeCart() {
    document.body.classList.remove("cart-open"); drawer.setAttribute("aria-hidden", "true");
    if (lastFocus) lastFocus.focus();
  }
  $$("[data-open-cart]").forEach((b) => b.addEventListener("click", openCart));
  $$("[data-close-cart]").forEach((b) => b.addEventListener("click", closeCart));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) closeCart(); });

  function renderCart() {
    view = "cart";
    $("#cart-title").textContent = "Your order";
    if (!cart.length) {
      body.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h13l-1.5 8.5a2 2 0 0 1-2 1.5H9.4a2 2 0 0 1-2-1.6L5.2 4H3"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>
        <p>Your cart is empty.</p><a class="btn btn-leaf" href="#shop" data-close-cart-link>Browse products</a></div>`;
      $("[data-close-cart-link]", body).addEventListener("click", closeCart);
      totals.hidden = true; return;
    }
    body.innerHTML = cart.map((l, i) => {
      const { p, v, total } = lineInfo(l);
      return `<div class="line">
        <img src="${p.image}.jpg" alt="" width="64" height="64">
        <div><b>${esc(p.name)}</b><small>${esc(v.label)} · ${naira(v.price)}</small>
          <div style="margin-top:8px"><span class="qty"><button type="button" data-line-step="-1" data-i="${i}" aria-label="Decrease">−</button><input type="number" min="1" max="99" value="${l.qty}" data-line-qty="${i}" aria-label="Quantity"><button type="button" data-line-step="1" data-i="${i}" aria-label="Increase">+</button></span></div></div>
        <div class="right"><b>${naira(total)}</b><button class="remove" type="button" data-remove="${i}">Remove</button></div>
      </div>`;
    }).join("");
    totals.hidden = false;
    totals.innerHTML = `<div class="t"><span>Subtotal</span><b>${naira(subtotal())}</b></div>
      <p class="notice" style="margin:0 0 14px">Delivery is added at checkout.</p>
      <button class="btn btn-primary btn-block" type="button" data-checkout>Checkout</button>`;
    $("[data-checkout]", totals).addEventListener("click", renderCheckout);
  }
  body.addEventListener("click", (e) => {
    const st = e.target.closest("[data-line-step]");
    if (st) { const l = cart[st.dataset.i]; l.qty = Math.min(99, Math.max(1, l.qty + Number(st.dataset.lineStep))); save(); renderCart(); return; }
    const rm = e.target.closest("[data-remove]");
    if (rm) { cart.splice(Number(rm.dataset.remove), 1); save(); renderCart(); }
  });
  body.addEventListener("change", (e) => {
    if (e.target.matches("[data-line-qty]")) { const l = cart[e.target.dataset.lineQty]; l.qty = Math.min(99, Math.max(1, parseInt(e.target.value, 10) || 1)); save(); renderCart(); }
  });

  /* ---------------- checkout ---------------- */
  const form = { name: "", phone: "", email: "", delivery: CFG.delivery[0].id, address: "", notes: "", pay: "transfer", website: "" };
  const deliveryOpt = () => CFG.delivery.find((d) => d.id === form.delivery);
  const hasPaystack = () => !!(CFG.paystackPublicKey && CFG.paystackPublicKey.startsWith("pk_"));
  const PAY_LABELS = {
    transfer: "Bank transfer: we send account details when we confirm",
    cod: "Pay on delivery or pickup (cash, POS or transfer)",
    online: "Pay now online with Paystack (card, transfer, USSD)",
  };
  function payOptions() {
    const d = deliveryOpt();
    const opts = ["transfer"];
    if (d.id !== "nigeria") opts.push("cod");            // no cash-on-delivery for interstate couriers
    if (hasPaystack() && d.fee !== null) opts.unshift("online");
    if (!opts.includes(form.pay)) form.pay = opts[0];
    return opts;
  }

  function renderCheckout() {
    view = "checkout";
    $("#cart-title").textContent = "Checkout";
    const hasKey = hasPaystack();
    body.innerHTML = `
      <button class="remove" type="button" data-back style="margin:14px 0 4px">← Back to cart</button>
      <form class="checkout" id="checkout-form" novalidate>
        <h4>Your details</h4>
        <div class="field"><label for="co-name">Full name</label><input id="co-name" name="name" required autocomplete="name" value="${esc(form.name)}"></div>
        <div class="field"><label for="co-phone">Phone / WhatsApp</label><input id="co-phone" name="phone" type="tel" required autocomplete="tel" inputmode="tel" value="${esc(form.phone)}"></div>
        <div class="field"><label for="co-email">Email ${hasKey ? "(for your payment receipt)" : "(optional)"}</label><input id="co-email" name="email" type="email" autocomplete="email" value="${esc(form.email)}"></div>
        <h4>Delivery</h4>
        <div class="field"><label for="co-delivery">Delivery option</label>
          <select id="co-delivery" name="delivery">${CFG.delivery.map((d) => `<option value="${d.id}" ${d.id === form.delivery ? "selected" : ""}>${esc(d.label)}${d.fee ? " — " + naira(d.fee) : d.fee === 0 ? " — Free" : ""}</option>`).join("")}</select></div>
        <div class="field" data-address-field><label for="co-address">Delivery address</label><textarea id="co-address" name="address" autocomplete="street-address">${esc(form.address)}</textarea></div>
        <div class="field"><label for="co-notes">Notes (optional)</label><input id="co-notes" name="notes" value="${esc(form.notes)}"></div>
        <h4>Payment</h4>
        <div class="field"><label for="co-pay">How will you pay?</label><select id="co-pay" name="pay" data-pay-select></select></div>
        <div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
      </form>`;
    $("[data-back]", body).addEventListener("click", renderCart);
    const f = $("#checkout-form");
    const sync = () => { Object.keys(form).forEach((k) => { if (f.elements[k]) form[k] = f.elements[k].value.trim(); }); renderCheckoutTotals(); };
    f.addEventListener("input", sync); f.addEventListener("change", sync);
    renderCheckoutTotals();
    setTimeout(() => $("#co-name").focus(), 30);
  }

  function renderCheckoutTotals() {
    const d = deliveryOpt();
    const addrField = $("[data-address-field]", body);
    if (addrField) addrField.hidden = d.id === "pickup";
    const sel = $("[data-pay-select]", body);
    if (sel) {
      const opts = payOptions();
      sel.innerHTML = opts.map((o) => `<option value="${o}" ${o === form.pay ? "selected" : ""}>${esc(PAY_LABELS[o])}</option>`).join("");
    }
    const feeKnown = d.fee !== null;
    const grand = subtotal() + (d.fee || 0);
    const online = form.pay === "online";
    totals.innerHTML = `
      <div class="t"><span>Subtotal</span><span>${naira(subtotal())}</span></div>
      <div class="t"><span>Delivery</span><span>${feeKnown ? (d.fee ? naira(d.fee) : "Free") : "To be confirmed"}</span></div>
      <div class="t grand"><span>Total</span><span>${naira(grand)}${feeKnown ? "" : " + delivery"}</span></div>
      <div class="pay-btns">
        ${online
          ? `<button class="btn btn-primary btn-block" type="button" data-pay>Pay ${naira(grand)} securely</button>`
          : `<button class="btn btn-primary btn-block" type="button" data-place>Place order</button>`}
        <button class="btn btn-outline btn-block" type="button" data-wa>Or order on WhatsApp</button>
      </div>
      <p class="notice">${online
        ? "You'll pay through Paystack's secure window. We never see your card details."
        : feeKnown
          ? "No payment now. We call or message you to confirm stock and delivery, then you pay " + (form.pay === "cod" ? "on delivery or pickup." : "by bank transfer.")
          : "No payment now. We confirm the delivery fee with you before you pay."}</p>`;
    const pay = $("[data-pay]", totals); if (pay) pay.addEventListener("click", payOnline);
    const place = $("[data-place]", totals); if (place) place.addEventListener("click", placeOrder);
    $("[data-wa]", totals).addEventListener("click", () => { if (validate(false)) sendWhatsApp(newRef(), "Pay on confirmation"); });
  }

  function validate(needEmail) {
    const f = $("#checkout-form");
    const errs = [];
    if (!form.name) errs.push(["co-name", "Please enter your name."]);
    if (!/^[+\d][\d\s-]{6,}$/.test(form.phone)) errs.push(["co-phone", "Please enter a phone number we can reach you on."]);
    if (needEmail && !/^\S+@\S+\.\S+$/.test(form.email)) errs.push(["co-email", "Paystack needs an email address for your receipt."]);
    if (form.delivery !== "pickup" && form.address.length < 6) errs.push(["co-address", "Please enter a delivery address."]);
    $$(".field input,.field textarea", f).forEach((i) => i.removeAttribute("aria-invalid"));
    if (errs.length) {
      errs.forEach(([id]) => $("#" + id).setAttribute("aria-invalid", "true"));
      toast(errs[0][1]); $("#" + errs[0][0]).focus(); return false;
    }
    return true;
  }

  const newRef = () => {
    const d = new Date(); const pad = (n) => String(n).padStart(2, "0");
    return `YF-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  };

  function orderText(ref, payment) {
    const d = deliveryOpt();
    const lines = cart.map((l) => { const { p, v, total } = lineInfo(l); return `• ${l.qty} × ${p.name} (${v.label}) — ${naira(total)}`; });
    return [
      `New order ${ref} — Yen Farms Consult website`, "",
      ...lines, "",
      `Subtotal: ${naira(subtotal())}`,
      `Delivery: ${d.label}${d.fee === null ? " (fee to confirm)" : d.fee ? " — " + naira(d.fee) : " — Free"}`,
      `Total: ${naira(subtotal() + (d.fee || 0))}${d.fee === null ? " + delivery" : ""}`,
      `Payment: ${payment}`, "",
      `Name: ${form.name}`, `Phone: ${form.phone}`,
      form.email ? `Email: ${form.email}` : null,
      d.id !== "pickup" ? `Address: ${form.address}` : null,
      form.notes ? `Notes: ${form.notes}` : null,
    ].filter((x) => x !== null).join("\n");
  }
  function orderPayload(ref, payment) {
    return {
      action: "order", ref, payment, delivery: form.delivery, website: form.website,
      items: cart.map((l) => ({ pid: l.pid, vid: l.vid, qty: l.qty })),
      customer: { name: form.name, phone: form.phone, email: form.email, address: form.address, notes: form.notes },
    };
  }
  /* Netlify Forms: works on the live Netlify site with no server of our own.
     Must be a urlencoded POST to "/" with the hidden form's name. */
  function netlifySubmit(formName, fields) {
    const data = new URLSearchParams({ "form-name": formName, ...fields });
    return fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() })
      .then((r) => r.ok).catch(() => false);
  }

  /* "Place order": the order goes straight to Yen Farms from the website. Uses the
     Google Sheet back-end when it's set up, and Netlify Forms otherwise (or if it fails). */
  async function placeOrder() {
    if (!validate(false)) return;
    const ref = newRef(), d = deliveryOpt();
    const btn = $("[data-place]", totals);
    if (btn) { btn.disabled = true; btn.textContent = "Placing order…"; }
    let ok = false;
    if (CFG.backendUrl) {
      const res = await api({ ...orderPayload(ref, "web"), payMethod: PAY_LABELS[form.pay] });
      if (res && res.ok === false && res.error !== "server_error" && res.error !== "busy") {
        toast("Please check your order details and try again."); renderCheckoutTotals(); return;
      }
      ok = !!(res && res.ok);
    }
    if (!ok) {
      ok = await netlifySubmit("order", {
        reference: ref, name: form.name, phone: form.phone, email: form.email,
        delivery: d.label, address: d.id === "pickup" ? "" : form.address,
        items: cart.map((l) => { const { p, v, total } = lineInfo(l); return `${l.qty} × ${p.name} (${v.label}) — ${naira(total)}`; }).join("\n"),
        subtotal: naira(subtotal()), delivery_fee: d.fee === null ? "To confirm" : naira(d.fee || 0),
        total: naira(subtotal() + (d.fee || 0)) + (d.fee === null ? " + delivery" : ""),
        payment: PAY_LABELS[form.pay], notes: form.notes, website: form.website,
      });
    }
    if (ok) { renderSuccess(ref, "web"); return; }
    renderCheckoutTotals();
    toast("Sorry, your order didn't go through. Please try again, or order on WhatsApp.");
  }

  function sendWhatsApp(ref, payment) {
    api(orderPayload(ref, "whatsapp"));            // saved to the order sheet in the background
    const url = `https://wa.me/${CFG.business.whatsapp}?text=${encodeURIComponent(orderText(ref, payment))}`;
    if (payment === "Pay on confirmation") renderSuccess(ref, "whatsapp"); // shows a "Send on WhatsApp" button too
    openWhatsApp(url);                             // straight from the click, so popup blockers allow it
  }

  /* Paystack inline checkout (loaded only when needed) */
  function loadPaystack() {
    return new Promise((res, rej) => {
      if (window.PaystackPop) return res();
      const s = document.createElement("script");
      s.src = "https://js.paystack.co/v2/inline.js"; s.onload = res; s.onerror = () => rej(new Error("Paystack could not load"));
      document.head.appendChild(s);
    });
  }
  async function payOnline() {
    if (!validate(true)) return;
    const ref = newRef(), d = deliveryOpt();
    const payBtn = $("[data-pay]", totals);
    if (payBtn) { payBtn.disabled = true; payBtn.textContent = "Preparing secure payment…"; }
    let total = subtotal() + (d.fee || 0);
    const [saved] = await Promise.all([
      api(orderPayload(ref, "paystack"), 8000),
      loadPaystack().catch(() => null),
    ]);
    if (payBtn) renderCheckoutTotals();
    if (!window.PaystackPop) { toast("Online payment is unavailable right now. Please order on WhatsApp."); return; }
    if (saved && saved.ok === false) { toast("We couldn't process this order. Please check your details or order on WhatsApp."); return; }
    if (saved && saved.ok && saved.total !== total) {
      // Prices changed since the page loaded: charge the server's figure and tell the customer.
      total = saved.total; toast(`Prices were updated. New total: ${naira(total)}`);
    }
    const amountKobo = total * 100;
    const popup = new window.PaystackPop();
    popup.newTransaction({
      key: CFG.paystackPublicKey,
      email: form.email,
      amount: amountKobo,
      currency: "NGN",
      reference: ref,
      metadata: {
        custom_fields: [
          { display_name: "Customer", variable_name: "customer", value: form.name },
          { display_name: "Phone", variable_name: "phone", value: form.phone },
          { display_name: "Delivery", variable_name: "delivery", value: d.label + (d.id !== "pickup" ? " — " + form.address : "") },
          { display_name: "Items", variable_name: "items", value: cart.map((l) => { const { p, v } = lineInfo(l); return `${l.qty}x ${p.name} ${v.label}`; }).join("; ") },
        ],
      },
      onSuccess: (t) => confirmPayment(t.reference || ref),
      onCancel: () => toast("Payment cancelled. Your cart is saved."),
    });
  }

  async function confirmPayment(ref) {
    view = "verifying";
    $("#cart-title").textContent = "Confirming payment";
    body.innerHTML = `<div class="success"><p style="color:var(--muted)">Confirming your payment with Paystack…</p></div>`;
    totals.hidden = true;
    let res = await api({ action: "verify", ref });
    if (res && res.status === "not_found") { await new Promise((r) => setTimeout(r, 2500)); res = await api({ action: "verify", ref }); }
    renderSuccess(ref, "paid", res && res.status);
  }

  function renderSuccess(ref, mode, verified) {
    const paid = mode === "paid", web = mode === "web";
    const text = orderText(ref, paid ? `Paid online (Paystack ref ${ref})` : web ? PAY_LABELS[form.pay] : "Pay on confirmation");
    const phone = form.phone;
    view = "success";
    $("#cart-title").textContent = paid ? "Payment received" : web ? "Order received" : "Order sent";
    body.innerHTML = `<div class="success">
      <div class="tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></div>
      <h3>Thank you, ${esc(form.name.split(" ")[0] || "")}!</h3>
      <p style="color:var(--muted);margin-top:10px">Your order reference is <b>${esc(ref)}</b>.
      ${web ? `We've received your order and will call or message you on <b>${esc(phone)}</b> to confirm stock, delivery and payment.`
        : !paid ? "Your order is ready in WhatsApp. <b>Press Send</b> in WhatsApp so it reaches us, then we will confirm your order and payment details."
        : verified === "paid" ? "Your payment is confirmed. We will call you to arrange delivery."
        : verified === "amount_mismatch" ? "We received your payment but need to check the amount. We will call you shortly."
        : "We have received your payment and will call you to arrange delivery."}</p>
      ${web ? `<p class="notice">Questions? Call <a href="tel:+${CFG.business.whatsapp}">${esc(CFG.business.phone)}</a> and quote your reference.</p>`
        : `<a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/${CFG.business.whatsapp}?text=${encodeURIComponent(text)}">${paid ? "Send order details on WhatsApp" : "Open WhatsApp to send my order"}</a>`}
      ${paid || web ? "" : `<p class="notice">WhatsApp didn't open? Tap the button above, or call <a href="tel:+${CFG.business.whatsapp}">${esc(CFG.business.phone)}</a> and quote your reference.</p>`}
    </div>`;
    totals.hidden = true;
    cart = []; save();
  }

  /* ---------------- farmers programme form ---------------- */
  const ff = $("#farmer-form");
  ff.addEventListener("submit", (e) => {
    e.preventDefault();
    const snap = {}; ["name", "phone", "lga", "crop", "size", "website"].forEach((n) => { snap[n] = ff.elements[n] ? ff.elements[n].value.trim() : ""; });
    const v = (n) => snap[n];
    const missing = ["name", "phone", "lga"].find((n) => !v(n));
    if (snap.website) return;
    if (missing) { ff.elements[missing].focus(); ff.elements[missing].setAttribute("aria-invalid", "true"); toast("Please fill in your name, phone and LGA."); return; }
    const msg = [
      "Farmers Programme — registration of interest", "",
      `Name: ${v("name")}`, `Phone: ${v("phone")}`, `LGA / community: ${v("lga")}`,
      `Main crop: ${v("crop")}`, `Farm size: ${v("size")}`,
    ].join("\n");
    const waUrl = `https://wa.me/${CFG.business.whatsapp}?text=${encodeURIComponent(msg)}`;
    const btn = $('button[type="submit"]', ff);
    btn.disabled = true; btn.textContent = "Sending…";
    const fields = { name: v("name"), phone: v("phone"), lga: v("lga"), crop: v("crop"), size: v("size"), website: v("website") };
    api({ action: "farmer", ...fields })
      .then((res) => (res && res.ok) ? true : netlifySubmit("farmer", fields))
      .then((ok) => {
        if (ok) {
          ff.innerHTML = `<h3>Thank you, ${esc(v("name").split(" ")[0])}!</h3>
            <p>We've received your details and will call you on ${esc(v("phone"))} to arrange an orientation and a field visit.</p>
            <a class="btn btn-primary btn-block" href="${waUrl}" target="_blank" rel="noopener">Also message us on WhatsApp</a>`;
        } else {
          btn.disabled = false; btn.textContent = "Register my interest";
          toast("Couldn't send it from the website. Opening WhatsApp instead…");
          window.location.href = waUrl;   // not a direct click any more, so a popup would be blocked
        }
      });
  });
})();
