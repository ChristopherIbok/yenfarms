/**
 * Yen Farms Consult — order back-end (Google Apps Script web app)
 *
 * What it does:
 *  - Saves every website order to the "Orders" sheet and every farmers-programme
 *    sign-up to the "Farmers" sheet.
 *  - Verifies Paystack payments with Paystack's API (using the SECRET key, which
 *    never leaves Google) and checks the amount against prices recalculated from
 *    the website's catalog.json, so a tampered browser can't under-pay.
 *  - Emails the business for each new order, payment and sign-up.
 *  - Accepts Paystack webhooks (charge.success) as a backup, in case the
 *    customer closes the page before the site reports the payment.
 *
 * Setup: see SETUP.md. Script properties needed (Project settings → Script properties):
 *   SITE_URL             e.g. https://yenfarms.netlify.app/   (with trailing slash)
 *   NOTIFY_EMAIL         where alerts go, e.g. yenfarmsconsult@gmail.com
 *   PAYSTACK_SECRET_KEY  sk_live_... (or sk_test_... while testing). Optional until Paystack is live.
 */

var SHEETS = {
  orders: {
    name: "Orders",
    headers: ["Date", "Reference", "Status", "Payment", "Customer", "Phone", "Email", "Delivery",
              "Address", "Items", "Subtotal (₦)", "Delivery fee (₦)", "Total (₦)", "Paid (₦)",
              "Paystack channel", "Paid at", "Notes", "Staff notes"],
  },
  farmers: {
    name: "Farmers",
    headers: ["Date", "Name", "Phone", "LGA / community", "Main crop", "Farm size", "Status", "Staff notes"],
  },
  log: { name: "Log", headers: ["Date", "Type", "Detail"] },
};

var ORDER_STATUSES = ["New (website)", "New (WhatsApp)", "Awaiting online payment", "PAID", "CHECK PAYMENT",
                      "Confirmed", "Dispatched", "Delivered", "Cancelled"];
var COL = { status: 3, paid: 14, channel: 15, paidAt: 16 }; // 1-based columns in Orders

/* ------------------------------------------------------------------ entry points */

function doGet() {
  return json_({ ok: true, service: "Yen Farms Consult order back-end" });
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return json_({ ok: false, error: "bad_json" });
  }
  try {
    // Paystack webhook (backup path). We never trust its body: we only take the
    // reference and ask Paystack's API directly, so a forged webhook can't mark
    // anything as paid.
    if (data && data.event && data.data && data.data.reference) {
      if (data.event === "charge.success") verifyPayment_(String(data.data.reference));
      return json_({ ok: true });
    }
    if (data.website) return json_({ ok: true }); // honeypot field filled → bot, ignore silently
    if (!rateOk_()) return json_({ ok: false, error: "busy" });

    switch (data.action) {
      case "order":  return json_(recordOrder_(data));
      case "verify": return json_(verifyPayment_(String(data.ref || "")));
      case "farmer": return json_(recordFarmer_(data));
      default:       return json_({ ok: false, error: "unknown_action" });
    }
  } catch (err) {
    log_("error", String(err && err.stack || err));
    return json_({ ok: false, error: "server_error" });
  }
}

/* ------------------------------------------------------------------ orders */

function recordOrder_(d) {
  var ref = String(d.ref || "");
  if (!/^YF-\d{8}-[A-Z0-9]{5}$/.test(ref)) return { ok: false, error: "bad_ref" };
  var c = d.customer || {};
  var name = clean_(c.name, 100), phone = clean_(c.phone, 30), email = clean_(c.email, 120);
  var address = clean_(c.address, 400), notes = clean_(c.notes, 400);
  if (!name) return { ok: false, error: "name_required" };
  if (!/^[+\d][\d\s-]{6,}$/.test(phone)) return { ok: false, error: "phone_required" };
  if (email && !/^\S+@\S+\.\S+$/.test(email)) email = "";

  var calc = priceOrder_(d.items, d.delivery);
  if (!calc.ok) return calc;
  if (calc.delivery.id !== "pickup" && address.length < 6) return { ok: false, error: "address_required" };

  var method = d.payment === "paystack" ? "Paystack (online)"
             : d.payment === "web" ? "Website — " + (clean_(d.payMethod, 80) || "pay on confirmation")
             : "WhatsApp (pay on confirmation)";
  var status = d.payment === "paystack" ? "Awaiting online payment"
             : d.payment === "web" ? "New (website)" : "New (WhatsApp)";

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_("orders");
    var existing = findRow_(sh, 2, ref);
    if (existing) return { ok: true, ref: ref, total: calc.total, feeKnown: calc.feeKnown, duplicate: true };
    sh.appendRow([new Date(), ref, status, method, name, phone, email, calc.delivery.label,
                  calc.delivery.id === "pickup" ? "" : address, calc.itemsText, calc.subtotal,
                  calc.feeKnown ? calc.fee : "TBC", calc.feeKnown ? calc.total : "TBC", "", "", "", notes, ""]
                 .map(cell_));
  } finally {
    lock.releaseLock();
  }

  if (d.payment !== "paystack") {
    notify_("New order " + ref + " — " + name + " (" + naira_(calc.total) + (calc.feeKnown ? "" : " + delivery") + ")",
      orderEmail_(ref, status, method, name, phone, email, calc, address, notes), email);
  }
  return { ok: true, ref: ref, total: calc.total, feeKnown: calc.feeKnown };
}

/** Recalculates the order from the live catalog: the browser's prices are never trusted. */
function priceOrder_(items, deliveryId) {
  var cat = catalog_();
  if (!Array.isArray(items) || !items.length || items.length > 30) return { ok: false, error: "no_items" };
  var lines = [], subtotal = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var p = cat.products.filter(function (x) { return x.id === it.pid; })[0];
    var v = p && p.variants.filter(function (x) { return x.id === it.vid; })[0];
    var qty = Math.floor(Number(it.qty));
    if (!p || !v || !p.available || !(qty >= 1 && qty <= 99)) return { ok: false, error: "bad_item" };
    subtotal += v.price * qty;
    lines.push(qty + " × " + p.name + " (" + v.label + ") — " + naira_(v.price * qty));
  }
  var del = cat.delivery.filter(function (x) { return x.id === deliveryId; })[0];
  if (!del) return { ok: false, error: "bad_delivery" };
  var feeKnown = del.fee !== null && del.fee !== undefined;
  var fee = feeKnown ? Number(del.fee) : 0;
  return { ok: true, itemsText: lines.join("\n"), subtotal: subtotal, fee: fee, feeKnown: feeKnown,
           total: subtotal + fee, delivery: del };
}

/* ------------------------------------------------------------------ payments */

function verifyPayment_(ref) {
  if (!/^YF-\d{8}-[A-Z0-9]{5}$/.test(ref)) return { ok: false, error: "bad_ref" };
  var key = prop_("PAYSTACK_SECRET_KEY");
  if (!key) return { ok: false, error: "paystack_not_configured" };

  var res = UrlFetchApp.fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(ref), {
    headers: { Authorization: "Bearer " + key }, muteHttpExceptions: true,
  });
  var body = {};
  try { body = JSON.parse(res.getContentText()); } catch (e) {}
  var tx = body && body.data;
  if (res.getResponseCode() !== 200 || !body.status || !tx) return { ok: true, status: "not_found" };
  if (tx.status !== "success") return { ok: true, status: String(tx.status) };

  var paidNaira = Number(tx.amount) / 100;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  var result, emailArgs = null;
  try {
    var sh = sheet_("orders");
    var row = findRow_(sh, 2, ref);
    if (!row) {
      // The order record never arrived (e.g. network drop) — record the payment anyway.
      var meta = (tx.metadata && tx.metadata.custom_fields) || [];
      var f = function (k) { var m = meta.filter(function (x) { return x.variable_name === k; })[0]; return m ? m.value : ""; };
      sh.appendRow([new Date(), ref, "CHECK PAYMENT", "Paystack (online)", f("customer"), f("phone"),
                    tx.customer && tx.customer.email || "", f("delivery"), "", f("items"), "", "", "",
                    paidNaira, tx.channel || "", tx.paid_at || "", "Order details came from Paystack only — check items and price.", ""]
                   .map(cell_));
      result = { ok: true, status: "paid_unmatched" };
      emailArgs = ["CHECK payment " + ref + " — " + naira_(paidNaira) + " received, order record missing",
                   "A Paystack payment arrived for " + ref + " but the order details weren't saved. Check the Paystack dashboard and the Orders sheet."];
    } else {
      // Already recorded (site report + webhook both arrive) → don't update or email twice.
      if (sh.getRange(row, COL.paid).getValue() !== "") {
        return { ok: true, status: sh.getRange(row, COL.status).getValue() === "CHECK PAYMENT" ? "amount_mismatch" : "paid" };
      }
      var expected = Number(sh.getRange(row, 13).getValue());
      var okAmount = tx.currency === "NGN" && isFinite(expected) && paidNaira >= expected;
      sh.getRange(row, COL.status).setValue(okAmount ? "PAID" : "CHECK PAYMENT");
      sh.getRange(row, COL.paid).setValue(paidNaira);
      sh.getRange(row, COL.channel).setValue(cell_(tx.channel || ""));
      sh.getRange(row, COL.paidAt).setValue(cell_(tx.paid_at || ""));
      var r = sh.getRange(row, 1, 1, 17).getValues()[0];
      result = { ok: true, status: okAmount ? "paid" : "amount_mismatch" };
      emailArgs = [(okAmount ? "PAID order " : "CHECK payment ") + ref + " — " + r[4] + " (" + naira_(paidNaira) + ")",
                   (okAmount ? "Payment verified with Paystack." : "Amount paid (" + naira_(paidNaira) + ") is less than the order total (" + naira_(expected) + "). Do not dispatch until checked.") +
                   "\n\nCustomer: " + r[4] + "\nPhone: " + r[5] + "\nEmail: " + r[6] + "\nDelivery: " + r[7] +
                   (r[8] ? "\nAddress: " + r[8] : "") + "\n\nItems:\n" + r[9] + "\n\nTotal: " + naira_(r[12]) +
                   (r[16] ? "\nNotes: " + r[16] : "") + "\n\nOpen the sheet: " + SpreadsheetApp.getActive().getUrl(),
                   r[6]];
    }
  } finally {
    lock.releaseLock();
  }
  if (emailArgs) notify_(emailArgs[0], emailArgs[1], emailArgs[2]);
  return result;
}

/* ------------------------------------------------------------------ farmers */

function recordFarmer_(d) {
  var name = clean_(d.name, 100), phone = clean_(d.phone, 30), lga = clean_(d.lga, 100);
  var crop = clean_(d.crop, 60), size = clean_(d.size, 60);
  if (!name || !lga || !/^[+\d][\d\s-]{6,}$/.test(phone)) return { ok: false, error: "missing_fields" };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    sheet_("farmers").appendRow([new Date(), name, phone, lga, crop, size, "New", ""].map(cell_));
  } finally {
    lock.releaseLock();
  }
  notify_("Farmers programme sign-up — " + name + " (" + lga + ")",
    "Name: " + name + "\nPhone: " + phone + "\nLGA / community: " + lga + "\nMain crop: " + crop +
    "\nFarm size: " + size + "\n\nOpen the sheet: " + SpreadsheetApp.getActive().getUrl());
  return { ok: true };
}

/* ------------------------------------------------------------------ one-time setup */

/** Run once from the editor (select "setup" → Run). Creates and formats the sheets. */
function setup() {
  var ss = SpreadsheetApp.getActive();
  Object.keys(SHEETS).forEach(function (k) {
    var def = SHEETS[k];
    var sh = ss.getSheetByName(def.name) || ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers])
      .setFontWeight("bold").setBackground("#3E643B").setFontColor("#F7F4EB");
    sh.setFrozenRows(1);
  });
  var orders = ss.getSheetByName(SHEETS.orders.name);
  orders.getRange("C2:C").setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ORDER_STATUSES, true).setAllowInvalid(true).build());
  orders.getRange("J:J").setWrap(true);
  orders.getRange("K:N").setNumberFormat("#,##0");
  var farmers = ss.getSheetByName(SHEETS.farmers.name);
  farmers.getRange("G2:G").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(["New", "Called", "Visited", "Enrolled", "Not now"], true).setAllowInvalid(true).build());
  var rules = [
    ["PAID", "#D9EAD3"], ["CHECK PAYMENT", "#F4CCCC"], ["New (WhatsApp)", "#FFF2CC"], ["New (website)", "#FFF2CC"], ["Cancelled", "#EEEEEE"],
  ].map(function (r) {
    return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(r[0]).setBackground(r[1])
      .setRanges([orders.getRange("C2:C")]).build();
  });
  orders.setConditionalFormatRules(rules);
  var sheet1 = ss.getSheetByName("Sheet1");
  if (sheet1 && sheet1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sheet1);

  var missing = ["SITE_URL", "NOTIFY_EMAIL"].filter(function (k) { return !prop_(k); });
  var msg = missing.length
    ? "Sheets ready. Still to add in Project settings → Script properties: " + missing.join(", ")
    : "Sheets ready. Catalog check: " + catalog_().products.length + " products loaded from " + prop_("SITE_URL");
  Logger.log(msg);
  return msg;
}

/** Optional: run from the editor to send yourself a test email. */
function testEmail() {
  notify_("Yen Farms back-end test", "If you can read this, order alerts will reach you.");
}

/* ------------------------------------------------------------------ helpers */

function catalog_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get("catalog");
  if (hit) return JSON.parse(hit);
  var site = prop_("SITE_URL");
  if (!site) throw new Error("SITE_URL script property is not set");
  var url = site.replace(/\/?$/, "/") + "assets/data/catalog.json";
  var res = UrlFetchApp.fetch(url + "?t=" + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error("Could not load catalog from " + url);
  var text = res.getContentText();
  var cat = JSON.parse(text);
  if (!cat.products || !cat.delivery) throw new Error("catalog.json is missing products or delivery");
  cache.put("catalog", text, 300); // 5 minutes
  return cat;
}

function sheet_(key) {
  var def = SHEETS[key];
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

function findRow_(sh, col, value) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var vals = sh.getRange(2, col, last - 1, 1).getValues();
  for (var i = vals.length - 1; i >= 0; i--) if (String(vals[i][0]) === value) return i + 2;
  return 0;
}

function notify_(subject, body, replyTo) {
  var to = prop_("NOTIFY_EMAIL") || Session.getEffectiveUser().getEmail();
  var opts = { to: to, subject: subject, body: body, name: "Yen Farms website" };
  if (replyTo && /^\S+@\S+\.\S+$/.test(replyTo)) opts.replyTo = replyTo;
  try { MailApp.sendEmail(opts); } catch (e) { log_("email_failed", String(e)); }
}

function orderEmail_(ref, status, method, name, phone, email, calc, address, notes) {
  return "Reference: " + ref + "\nStatus: " + status + "\nPayment: " + method +
    "\n\nCustomer: " + name + "\nPhone: " + phone + (email ? "\nEmail: " + email : "") +
    "\nDelivery: " + calc.delivery.label + (calc.delivery.id !== "pickup" && address ? "\nAddress: " + address : "") +
    "\n\nItems:\n" + calc.itemsText + "\n\nSubtotal: " + naira_(calc.subtotal) +
    "\nDelivery fee: " + (calc.feeKnown ? naira_(calc.fee) : "to confirm") +
    "\nTotal: " + naira_(calc.total) + (calc.feeKnown ? "" : " + delivery") +
    (notes ? "\nNotes: " + notes : "") +
    "\n\n" + (status === "New (website)" ? "Placed on the website: call or message the customer to confirm." : "The customer was sent to WhatsApp to confirm.") +
    " Open the sheet: " + SpreadsheetApp.getActive().getUrl();
}

function rateOk_() {
  // At most 60 writes per minute overall — protects the email/sheet quotas from spam bursts.
  var cache = CacheService.getScriptCache();
  var k = "rate_" + Math.floor(Date.now() / 60000);
  var n = Number(cache.get(k) || 0) + 1;
  cache.put(k, String(n), 120);
  return n <= 60;
}

function log_(type, detail) {
  try { sheet_("log").appendRow([new Date(), type, String(detail).slice(0, 2000)]); } catch (e) {}
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k) || ""; }

/** Trim, cap length, and stop spreadsheet formula injection (=, +, -, @ at the start). */
function clean_(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B-\u001F]/g, "").trim().slice(0, max || 200); }
function cell_(v) { return (typeof v === "string" && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }

function naira_(n) { return "₦" + Number(n || 0).toLocaleString("en-NG"); }

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
