# Fidget Orbs

Mobile-first static storefront for GitHub Pages. Product details are in `products.js`, image assets are in `Assets/`, and all orders are written through the Google Apps Script web app in `Code.gs` to the existing spreadsheet's `Orders` tab.

## Order API setup

The Apps Script project must use the complete `Code.gs` in this repository. It reads these Script Properties (Apps Script editor → **Project Settings** → **Script Properties**):

- `SPREADSHEET_ID`: ID of the existing spreadsheet. Keep existing rows; the initializer only creates or adds missing headers.
- `ADMIN_SECRET`: a long, random secret used only for administrator updates. Never put it in website files.

The frontend has one public configuration value in `order-config.js`:

- `webAppUrl`: deployed Apps Script URL ending in `/exec`.

Payment instructions in `order-config.js` are the existing Telebirr/CBE details. Change them only if the account details change. The Apps Script product catalogue in `Code.gs` must remain synchronized with `products.js`; server prices are authoritative at ETB 500 each.

## Deploy or update the Apps Script web app

1. Open the existing Google Apps Script project attached to the order spreadsheet (or open the existing script project that currently contains `Code.gs`).
2. Replace the project's `Code.gs` with the complete repository version.
3. Open **Project Settings → Script Properties**. Set `SPREADSHEET_ID` to the existing spreadsheet ID and `ADMIN_SECRET` to a newly generated long random value. Do not add the admin secret to this repository.
4. Save, choose `initializeOrdersSheet` in the function picker, and run it. Review and grant the requested Spreadsheet permissions. It verifies the `Orders` tab and adds missing headers without clearing existing data.
5. Choose **Deploy → New deployment → Web app** (or **Manage deployments → Edit** to update an existing deployment).
6. Set **Execute as** to your account. Set access to **Anyone** so GitHub Pages customers can submit orders and track them. The endpoint is public; validation, rate limits, idempotency, and phone-plus-order matching are enforced server-side. Keep the admin secret private.
7. Deploy, copy the URL ending in `/exec`, and set `webAppUrl` in `order-config.js` to that URL.
8. Save the website change and publish it to GitHub Pages over HTTPS.
9. For every later `Code.gs` change, create a new deployment version or edit the existing deployment and select a new version. `/dev` URLs only work for script editors and must not be used on the public website.

## Spreadsheet behavior

The script opens the spreadsheet named by `SPREADSHEET_ID`; it does not create a new spreadsheet. It uses an `Orders` worksheet, creating that tab only if it is missing. It preserves existing rows, maps known legacy header names, and appends missing columns. The required columns are Timestamp, Order ID, Customer Name, Phone Number, Product ID, Product Name, Quantity, Unit Price, Total Price, Location, Payment Method, Order Status, and Payment Status. An additional **Idempotency Key** column is maintained to make retries safe.

New orders are saved with `Pending` order status. Cash orders start `Unpaid`; Telebirr and CBE orders start `Awaiting Verification`. The script never marks an online payment as paid automatically. Tracking returns an order only when both the order number and phone number match.

## Administrator updates

For manual updates inside Apps Script, add temporary Script Properties `ADMIN_UPDATE_ORDER_ID` and one or both of `ADMIN_UPDATE_ORDER_STATUS` / `ADMIN_UPDATE_PAYMENT_STATUS`, then run `runAdminUpdateFromEditor`. Those temporary values are removed after the attempt. Allowed order statuses are Pending, Confirmed, Processing, Ready, Completed, and Cancelled. Allowed payment statuses are Unpaid, Awaiting Verification, Paid, and Refunded.

The web API also accepts a `POST` operation with `action: "adminUpdate"`, `orderId`, at least one of `orderStatus` or `paymentStatus`, and `adminSecret`. Send that request only from a private administrator tool; do not add an admin form or secret to the public site.

## Browser and CORS note

The GitHub Pages site calls the Apps Script web app with HTTPS `fetch`: POST uses a simple `text/plain` JSON body to avoid a CORS preflight, and tracking uses GET. Apps Script ContentService redirects JSON responses to a one-time `script.googleusercontent.com` URL and does not let a script set arbitrary CORS or cache headers. Whether the final response is readable by the deployed browser must be verified after deployment on the actual GitHub Pages origin. The frontend never treats an opaque/no-CORS response as success. If the browser blocks the response, do not switch to `mode: "no-cors"` or a hidden iframe; use a same-origin server/proxy or host the interface in Apps Script HTML Service before claiming a verified order flow.

## Product images

Product cards load images lazily and decode asynchronously. Source dimensions are set to avoid layout shifts. The All Six image remains promotional and is not an orderable product. Existing WebP product assets are retained.

## Local verification

Run `node --check order.js`, `node --check track.js`, and `node --check main.js` for frontend syntax. The full save-and-track workflow requires the configured Google Script deployment and the existing spreadsheet; do not call it verified until a real test row is checked in the sheet and removed or otherwise clearly marked afterward.
