# Order back-end setup (about 15 minutes, free)

The back-end is a Google Apps Script attached to a Google Sheet, running on the business Google account. Once it's set up:

- Every website order goes into the **Orders** tab and every farmers-programme sign-up into the **Farmers** tab, even if the customer never presses send in WhatsApp.
- Paystack payments are **checked automatically** against prices worked out from `catalog.json`. An order is marked **PAID** only after Paystack confirms the right amount.
- An **email alert** goes out for each WhatsApp order, each confirmed payment and each farmer sign-up.

It costs nothing. Google's free limits (about 100 alert emails a day) are well above what a new shop needs.

Do these steps while signed in to the business Google account (e.g. yenfarmsconsult@gmail.com).

## 1. Create the sheet and paste the code
1. Go to sheets.google.com and create a blank sheet. Name it **Yen Farms — Website Orders**.
2. Open **Extensions → Apps Script**.
3. Delete what's in `Code.gs` and paste in the whole of [`Code.gs`](Code.gs) from this folder.
4. Press **Save** (the disk icon) and name the project **Yen Farms back-end**.

## 2. Add the settings
1. In Apps Script, open **Project settings** (the gear icon on the left).
2. Under **Script properties**, choose **Add script property** for each of these:

| Property | Value |
|---|---|
| `SITE_URL` | `https://christopheribok.github.io/yenfarms/` (with the slash at the end) |
| `NOTIFY_EMAIL` | the address that should receive order alerts |
| `PAYSTACK_SECRET_KEY` | from Paystack → Settings → API Keys & Webhooks. Use `sk_test_…` while testing and `sk_live_…` when live. Leave it out until you have a Paystack account. |

3. Click **Save script properties**.

The secret key stays inside Google. Never put it in the website files.

## 3. Run setup once
1. Go back to the **Editor** and pick **setup** in the function dropdown at the top. Click **Run**.
2. Google asks for permission. Click **Review permissions**, choose the business account, then **Advanced → Go to Yen Farms back-end (unsafe) → Allow**.
   - You see "unsafe" because this is your own private script, not one from the Google store.
   - It asks for access to the sheet, sending email and fetching web pages: Paystack and your catalog.
3. The sheet now has formatted **Orders**, **Farmers** and **Log** tabs.
4. Optional: run **testEmail** to check that alerts arrive.

## 4. Publish it as a web app
1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Fill in:
   - Description: `v1`
   - Execute as: **Me**
   - Who has access: **Anyone** (the website and Paystack need to reach it; only your script can read the sheet).
4. Click **Deploy** and copy the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.

## 5. Connect the website
1. Paste the URL into `assets/js/config.js` as the `backendUrl` value.
2. Push the change. Or send me the URL and I'll do it.
3. The farmers form button changes to "Register my interest" and orders start appearing in the sheet.

## 6. Paystack webhook (backup, recommended)
1. In Paystack, go to **Settings → API Keys & Webhooks → Webhook URL** and paste the same web app URL.
2. If a customer pays and closes the page straight away, the webhook still gets the payment marked in the sheet.
3. The script never trusts the webhook itself. It always re-checks the payment with Paystack.

## Using the sheet day to day

| Status | Meaning |
|---|---|
| New (WhatsApp) | Order placed and sent to WhatsApp. Confirm it with the customer and take payment. |
| Awaiting online payment | The customer opened Paystack but hasn't paid yet. These can be abandoned carts; ignore old ones. |
| **PAID** | Paystack confirmed the full amount. Safe to dispatch. |
| **CHECK PAYMENT** | The amount paid was too low, or a payment came in without the order details. Check in Paystack before dispatching. |
| Confirmed / Dispatched / Delivered / Cancelled | Set these yourself from the dropdown as the order moves along. |

Use the "Staff notes" column for your own notes. The website never writes to it.

## Changing prices
Edit `assets/data/catalog.json` in the website and push it. The back-end reads prices from the live site and picks up changes within about 5 minutes. You never edit prices in two places.

## Updating the script later
1. Paste the new code into the editor.
2. Go to **Deploy → Manage deployments**, click the pencil, set **Version: New version**, then **Deploy**.
3. The URL stays the same.
