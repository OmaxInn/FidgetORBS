# Fidget Orbs website

Static GitHub Pages storefront with a Google Apps Script + Google Sheets + Google Drive order backend.

## 1. Add product images

Put your real product images in `assets/products/` and use these filenames, or change the paths in `js/products.js`:
- `orb-blue.webp`
- `gear-blue.webp`
- `orb-red.webp`
- `gear-red.webp`
- `orb-black.webp`
- `gear-black.webp`

## 2. Set product prices

Edit `js/products.js` and `google-apps-script/Code.gs`. Prices must match in both places. Use ETB numbers, for example `250`. Do not accept orders while prices are zero.

## 3. Set payment details

Edit `js/config.js`:
- `telebirrDisplay`
- `cbeDisplay`

These are display instructions only. Confirm payment manually before changing an order's payment status in the Google Sheet.

## 4. Set up Google Sheets and Drive

1. Create a Google Sheet.
2. Copy the spreadsheet ID from its URL and paste it into `SHEET_ID` in `Code.gs`.
3. Create a Google Drive folder for payment screenshots.
4. Copy the folder ID and paste it into `DRIVE_FOLDER_ID`.
5. In Apps Script, run `setupOrdersSheet()` once and authorize it.
6. Ensure the Drive folder is accessible only to the account that manages orders. Uploaded screenshots are stored privately.

## 5. Deploy Apps Script

1. In Apps Script choose **Deploy → New deployment**.
2. Select **Web app**.
3. Execute as **Me**.
4. Set access to **Anyone** (the public storefront must submit orders).
5. Deploy and copy the URL ending in `/exec`.
6. Paste that URL into `apiUrl` in `js/config.js`.
7. If you change the Apps Script code later, create a new version of the deployment.

## 6. Publish on GitHub Pages

1. Create a repository named `fidget-orbs`.
2. Upload the contents of this folder (not the containing folder itself).
3. Go to Settings → Pages.
4. Choose Deploy from a branch, `main`, `/ (root)`.

## Important limitations and security notes

- This starter stores orders and private payment screenshots. Do not share the Drive folder publicly.
- The public order status endpoint exposes only basic order information for anyone who has the unique order ID. Treat the order URL as private.
- Add spam protection / rate limiting before advertising the site widely. Apps Script quotas apply.
- Verify every payment in Telebirr/CBE independently. A screenshot is not proof of settled funds.
- The frontend and backend product IDs/prices must match. The backend is authoritative for price.
- Test with a low-value test order before launch.
- The current starter supports one product per order. A cart with multiple products can be added later.
- Never commit passwords, bank PINs, private API keys, or customer data to GitHub.
