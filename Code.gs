/*
 FIDGET ORBS ORDER BACKEND
 1) Create a Google Sheet and copy its ID into SHEET_ID below.
 2) Create a Google Drive folder for payment screenshots and copy its ID into DRIVE_FOLDER_ID.
 3) Deploy as a Web App: Execute as Me; access Anyone.
 4) Copy the /exec URL into js/config.js.
 Do not put bank passwords, PINs, or private login credentials here.
*/

const SHEET_ID = "PASTE_GOOGLE_SHEET_ID_HERE";
const DRIVE_FOLDER_ID = "PASTE_GOOGLE_DRIVE_FOLDER_ID_HERE";
const SHEET_NAME = "Orders";

// Keep this product list in sync with js/products.js. Prices are ETB.
const PRODUCTS = {
  "orb-blue":  { name: "Orb Spinner — Glossy Blue", price: 0 },
  "gear-blue": { name: "Gear Spinner — Glossy Blue", price: 0 },
  "orb-red":   { name: "Orb Spinner — Glossy Red", price: 0 },
  "gear-red":  { name: "Gear Spinner — Glossy Red", price: 0 },
  "orb-black": { name: "Orb Spinner — Glossy Black", price: 0 },
  "gear-black":{ name: "Gear Spinner — Glossy Black", price: 0 }
};

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action === "getOrder") {
    const result = getOrder_(String(e.parameter.id || ""));
    return jsonp_(e.parameter.callback, result);
  }
  return ContentService.createTextOutput("Fidget Orbs order service is running.");
}


function doPost(e) {
  let result;

  try {
    const p = (e && e.parameter) || {};

    if (p.action !== "createOrder") {
      throw new Error("Invalid request.");
    }

    result = createOrder_(p);

  } catch (err) {
    result = {
      ok: false,
      error: err.message || "Could not save order."
    };
  }

  const message = JSON.stringify({
    type: "fidget-orbs-response",
    data: result
  }).replace(/</g, "\\u003c");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body>
        <script>
          window.parent.postMessage(${message}, "*");
        </script>
      </body>
    </html>
  `;

  return HtmlService
    .createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function createOrder_(p) {
  validateSetup_();
  const name = clean_(p.customerName, 100);
  const phone = clean_(p.phone, 30);
  const productId = clean_(p.productId, 60);
  const quantity = Number(p.quantity);
  const paymentMethod = clean_(p.paymentMethod, 30);
  const notes = clean_(p.notes, 500);
  if (!name || !phone) throw new Error("Name and phone number are required.");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw new Error("Quantity must be between 1 and 20.");
  if (!["Telebirr", "CBE"].includes(paymentMethod)) throw new Error("Choose a valid payment method.");
  const product = PRODUCTS[productId];
  if (!product || !(Number(product.price) > 0)) throw new Error("This product is unavailable or its price has not been configured.");
  const data = String(p.proofData || "");
  const mime = String(p.proofMimeType || "");
  if (!data || !["image/png", "image/jpeg", "image/webp"].includes(mime)) throw new Error("A valid payment screenshot is required.");
  if (data.length > 4.2 * 1024 * 1024) throw new Error("Screenshot is too large. Please upload an image under 3 MB.");

  const bytes = Utilities.base64Decode(data);
  const extension = mime === "image/png" ? "png" : (mime === "image/webp" ? "webp" : "jpg");
  const blob = Utilities.newBlob(bytes, mime, "payment-" + Date.now() + "." + extension);
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

  const orderId = "FO-" + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd") + "-" + Utilities.getUuid().slice(0, 8).toUpperCase();
  const total = Number(product.price) * quantity;
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error("Orders sheet tab not found. Create a tab named Orders.");
  sheet.appendRow([
    new Date(), orderId, name, phone, productId, product.name, quantity, product.price,
    total, paymentMethod, file.getId(), file.getUrl(), "Pending", "Pending verification", notes
  ]);
  return { ok: true, orderId: orderId };
}

function getOrder_(orderId) {
  validateSetup_();
  if (!/^FO-\d{8}-[A-F0-9]{8}$/.test(orderId)) return { ok: false, error: "Invalid order link." };
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return { ok: false, error: "Order not found." };
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][1]) === orderId) {
      return { ok: true, order: {
        orderId: orderId,
        product: String(rows[i][5]),
        quantity: String(rows[i][6]),
        total: Number(rows[i][8]).toLocaleString("en-ET") + " ETB",
        paymentMethod: String(rows[i][9]),
        status: String(rows[i][12] || "Pending"),
        paymentStatus: String(rows[i][13] || "Pending verification"),
        createdAt: Utilities.formatDate(new Date(rows[i][0]), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm")
      }};
    }
  }
  return { ok: false, error: "Order not found." };
}

function jsonp_(callback, data) {
  const safeCallback = String(callback || "");
  if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(safeCallback)) {
    return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(safeCallback + "(" + JSON.stringify(data).replace(/</g, "\\u003c") + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function validateSetup_() {
  if (SHEET_ID.indexOf("PASTE_") === 0 || DRIVE_FOLDER_ID.indexOf("PASTE_") === 0) {
    throw new Error("The order backend has not been configured by the site owner.");
  }
}

function clean_(value, max) {
  return String(value || "").replace(/[<>]/g, "").trim().slice(0, max);
}

// Run once manually to create the header row.
function setupOrdersSheet() {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME) ||
    SpreadsheetApp.openById(SHEET_ID).insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Created At", "Order ID", "Customer Name", "Phone", "Product ID", "Product", "Quantity", "Unit Price ETB", "Total ETB", "Payment Method", "Screenshot File ID", "Screenshot URL", "Order Status", "Payment Status", "Notes"]);
    sheet.setFrozenRows(1);
  }
}
