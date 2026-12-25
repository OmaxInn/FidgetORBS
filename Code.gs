
/**
 * Fidget Orbs order API.
 * Configure SPREADSHEET_ID and ADMIN_SECRET in Apps Script > Project Settings
 * > Script Properties. Deploy as a web app that executes as the owner.
 *
 * Public operations: POST {action:"createOrder", ...}; GET
 * ?action=track&orderId=...&phone=...
 * Administrative operation: POST {action:"adminUpdate", ...}; never put the
 * admin secret in website JavaScript.
 */



const ORDER_SHEET_NAME = "Orders";
const ORDER_HEADERS = [
  "Timestamp", "Order ID", "Customer Name", "Phone Number", "Product ID",
  "Product Name", "Quantity", "Unit Price", "Total Price", "Location",
  "Payment Method", "Order Status", "Payment Status", "Idempotency Key"
];
const ORDER_STATUSES = ["Pending", "Confirmed", "Processing", "Ready", "Completed", "Cancelled"];
const PAYMENT_STATUSES = ["Unpaid", "Awaiting Verification", "Paid", "Refunded"];
const ALLOWED_PAYMENTS = ["Cash In Person", "Telebirr", "CBE"];
const ALLOWED_LOCATIONS = ["SHOPIES", "AHUN", "STAIRS", "TOY STORE", "REMOTE", "OTHER"];
const APPROVED_PRODUCTS = {
  "black": { name: "black", price: 500 },
  "black-white": { name: "black & white", price: 1000 },
  "white-black": { name: "White & black", price: 1000 },
  "green": { name: "green", price: 500, inStock: false },
  "green-black": { name: "green and balck", price: 500, inStock: false},
  "black-and-green": { name: "Black and Green", price: 500 ,inStock: false }
};

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (params.action === "track") {
      return jsonOutput_(trackOrder_(params.orderId, params.phone));
    }
    if (params.action === "health") {
      return jsonOutput_({ ok: true, service: "fidget-orbs-orders" });
    }
    return jsonOutput_({ ok: false, error: "Unknown operation." });
  } catch (error) {
    return jsonOutput_({ ok: false, error: publicError_(error) });
  }
}

function doPost(e) {
  try {
    const request = parseRequest_(e);
    if (request.action === "createOrder") return jsonOutput_(createOrder_(request));
    if (request.action === "adminUpdate") return jsonOutput_(adminUpdate_(request));
    return jsonOutput_({ ok: false, error: "Unknown operation." });
  } catch (error) {
    return jsonOutput_({ ok: false, error: publicError_(error) });
  }
}

function createOrder_(request) {
  const name = cleanText_(request.customerName, 100);
  const phone = cleanText_(request.phone, 30);
  const productId = cleanText_(request.productId, 60);
  const quantity = Number(request.quantity);
  const location = cleanText_(request.location, 80);
  const paymentMethod = cleanText_(request.paymentMethod, 30);
  const idempotencyKey = cleanText_(request.idempotencyKey, 100);
  const product = Object.prototype.hasOwnProperty.call(APPROVED_PRODUCTS, productId)
    ? APPROVED_PRODUCTS[productId]
    : null;

  if (!name || !phone || !productId || !location || !paymentMethod) {
    throw new Error("Please complete every required order field.");
  }
  if (!/^\+?[0-9 ().-]{7,30}$/.test(phone) || phone.replace(/\D/g, "").length < 7) {
    throw new Error("Enter a valid phone number.");
  }
  if (!product || product.inStock === false) throw new Error("That product is not available.");
  if (!ALLOWED_LOCATIONS.includes(location)) throw new Error("Choose a valid location.");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    throw new Error("Quantity must be between 1 and 20.");
  }
  if (!ALLOWED_PAYMENTS.includes(paymentMethod)) throw new Error("Choose a valid payment method.");
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(idempotencyKey)) {
    throw new Error("Refresh the page and try submitting again.");
  }
  if (String(request.website || "").trim()) throw new Error("Order could not be accepted.");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getOrdersSheet_();
    const columns = getColumnMap_(sheet);
    const existing = findByValue_(sheet, columns["Idempotency Key"], idempotencyKey);
    if (existing) return confirmationFromRow_(sheet, columns, existing);

    enforcePhoneRateLimit_(phone);
    const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd");
    const orderId = nextOrderId_(sheet, columns["Order ID"], today);
    const total = product.price * quantity;
    const row = new Array(sheet.getLastColumn()).fill("");
    const values = {
      "Timestamp": new Date(), "Order ID": orderId,
      "Customer Name": safeCell_(name), "Phone Number": safeCell_(phone),
      "Product ID": productId, "Product Name": product.name,
      "Quantity": quantity, "Unit Price": product.price, "Total Price": total,
      "Location": safeCell_(location), "Payment Method": paymentMethod,
      "Order Status": "Pending",
      "Payment Status": paymentMethod === "Cash In Person" ? "Unpaid" : "Awaiting Verification",
      "Idempotency Key": idempotencyKey
    };
    Object.keys(values).forEach(header => row[columns[header] - 1] = values[header]);
    sheet.appendRow(row);
    SpreadsheetApp.flush();

    return {
      ok: true,
      order: {
        orderId: orderId, customerName: name, product: product.name,
        quantity: quantity, total: total, orderStatus: "Pending",
        paymentStatus: values["Payment Status"],
        message: "Your order was saved. Keep your order number to track it."
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function trackOrder_(orderIdValue, phoneValue) {
  const orderId = cleanText_(orderIdValue, 40).toUpperCase();
  const phone = normalizePhone_(phoneValue);
  if (!/^FO-\d{8}-\d{3,}$/.test(orderId) || phone.length < 7) {
    throw new Error("Enter a valid order number and phone number.");
  }

  const sheet = getOrdersSheet_();
  const columns = getColumnMap_(sheet);
  const rowNumber = findByValue_(sheet, columns["Order ID"], orderId);
  if (!rowNumber) throw new Error("We could not find an order with those details.");

  const row = sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (normalizePhone_(row[columns["Phone Number"] - 1]) !== phone) {
    throw new Error("We could not find an order with those details.");
  }
  return { ok: true, order: publicOrder_(row, columns) };
}

function adminUpdate_(request) {
  const expected = PropertiesService.getScriptProperties().getProperty("ADMIN_SECRET");
  const supplied = String(request.adminSecret || "");
  if (!expected || !constantTimeEquals_(expected, supplied)) throw new Error("Not authorized.");

  const orderId = cleanText_(request.orderId, 40).toUpperCase();
  const orderStatus = cleanText_(request.orderStatus, 30);
  const paymentStatus = cleanText_(request.paymentStatus, 40);
  if (!orderStatus && !paymentStatus) throw new Error("Provide an order status or payment status to update.");
  if (orderStatus && !ORDER_STATUSES.includes(orderStatus)) throw new Error("Invalid order status.");
  if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) throw new Error("Invalid payment status.");

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getOrdersSheet_();
    const columns = getColumnMap_(sheet);
    const rowNumber = findByValue_(sheet, columns["Order ID"], orderId);
    if (!rowNumber) throw new Error("Order not found.");
    if (orderStatus) sheet.getRange(rowNumber, columns["Order Status"]).setValue(orderStatus);
    if (paymentStatus) sheet.getRange(rowNumber, columns["Payment Status"]).setValue(paymentStatus);
    SpreadsheetApp.flush();
    return { ok: true, orderId: orderId, orderStatus: orderStatus || "unchanged", paymentStatus: paymentStatus || "unchanged" };
  } finally {
    lock.releaseLock();
  }
}

/** Admin convenience function, callable only inside the Apps Script editor. */
function updateOrderStatusFromEditor(orderId, orderStatus, paymentStatus) {
  const secret = PropertiesService.getScriptProperties().getProperty("ADMIN_SECRET");
  return adminUpdate_({
    orderId: orderId, orderStatus: orderStatus,
    paymentStatus: paymentStatus, adminSecret: secret
  });
}

/**
 * Optional editor workflow: set ADMIN_UPDATE_ORDER_ID and one or both of
 * ADMIN_UPDATE_ORDER_STATUS / ADMIN_UPDATE_PAYMENT_STATUS in Script Properties,
 * run once, then the one-time inputs are removed automatically.
 */
function runAdminUpdateFromEditor() {
  const properties = PropertiesService.getScriptProperties();
  const orderId = properties.getProperty("ADMIN_UPDATE_ORDER_ID");
  const orderStatus = properties.getProperty("ADMIN_UPDATE_ORDER_STATUS");
  const paymentStatus = properties.getProperty("ADMIN_UPDATE_PAYMENT_STATUS");
  try {
    return adminUpdate_({
      orderId: orderId, orderStatus: orderStatus, paymentStatus: paymentStatus,
      adminSecret: properties.getProperty("ADMIN_SECRET")
    });
  } finally {
    properties.deleteProperty("ADMIN_UPDATE_ORDER_ID");
    properties.deleteProperty("ADMIN_UPDATE_ORDER_STATUS");
    properties.deleteProperty("ADMIN_UPDATE_PAYMENT_STATUS");
  }
}

function initializeOrdersSheet() {
  const sheet = getOrdersSheet_();
  getColumnMap_(sheet);
  sheet.setFrozenRows(1);
  return "Orders headers verified; existing order rows were preserved.";
}

function getOrdersSheet_() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!spreadsheetId) throw new Error("The spreadsheet has not been configured.");
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  return spreadsheet.getSheetByName(ORDER_SHEET_NAME) || spreadsheet.insertSheet(ORDER_SHEET_NAME);
}

function getColumnMap_(sheet) {
  let lastColumn = Math.max(sheet.getLastColumn(), 1);
  if (sheet.getLastRow() === 0 || (sheet.getLastRow() === 1 && !sheet.getRange(1, 1).getValue())) {
    sheet.getRange(1, 1, 1, ORDER_HEADERS.length).setValues([ORDER_HEADERS]);
    lastColumn = ORDER_HEADERS.length;
  }
  let headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0].map(String);
  const aliases = {
    "Timestamp": ["Created At"], "Phone Number": ["Phone"],
    "Product Name": ["Product"], "Unit Price": ["Unit Price ETB"],
    "Total Price": ["Total ETB"]
  };
  const map = {};
  ORDER_HEADERS.forEach(header => {
    let index = headers.indexOf(header);
    if (index < 0) {
      const alias = (aliases[header] || []).find(value => headers.indexOf(value) >= 0);
      if (alias) index = headers.indexOf(alias);
    }
    if (index < 0) {
      lastColumn += 1;
      sheet.getRange(1, lastColumn).setValue(header);
      headers.push(header);
      index = lastColumn - 1;
    }
    map[header] = index + 1;
  });
  return map;
}

function nextOrderId_(sheet, orderIdColumn, dateStamp) {
  const lastRow = sheet.getLastRow();
  const ids = lastRow > 1
    ? sheet.getRange(2, orderIdColumn, lastRow - 1, 1).getDisplayValues().flat()
    : [];
  let highest = 0;
  ids.forEach(id => {
    const match = String(id).match(new RegExp("^FO-" + dateStamp + "-(\\d+)$"));
    if (match) highest = Math.max(highest, Number(match[1]));
  });
  return "FO-" + dateStamp + "-" + String(highest + 1).padStart(3, "0");
}

function findByValue_(sheet, column, value) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const found = sheet.getRange(2, column, lastRow - 1, 1)
    .createTextFinder(String(value)).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function confirmationFromRow_(sheet, columns, rowNumber) {
  const row = sheet.getRange(rowNumber, 1, 1, sheet.getLastColumn()).getValues()[0];
  const order = publicOrder_(row, columns);
  return {
    ok: true,
    order: {
      orderId: order.orderId, customerName: order.customerName,
      product: order.product, quantity: order.quantity, total: order.total,
      orderStatus: order.orderStatus, paymentStatus: order.paymentStatus,
      message: "Your order was already saved. Keep your order number to track it."
    }
  };
}

function publicOrder_(row, columns) {
  return {
    orderId: String(row[columns["Order ID"] - 1]),
    customerName: String(row[columns["Customer Name"] - 1]),
    product: String(row[columns["Product Name"] - 1]),
    quantity: Number(row[columns["Quantity"] - 1]),
    total: Number(row[columns["Total Price"] - 1]),
    location: String(row[columns["Location"] - 1]),
    paymentMethod: String(row[columns["Payment Method"] - 1]),
    orderStatus: String(row[columns["Order Status"] - 1]),
    paymentStatus: String(row[columns["Payment Status"] - 1])
  };
}

function enforcePhoneRateLimit_(phone) {
  const cache = CacheService.getScriptCache();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, normalizePhone_(phone));
  const key = "order-rate-" + Utilities.base64EncodeWebSafe(digest);
  const attempts = Number(cache.get(key) || 0);
  if (attempts >= 5) throw new Error("Too many recent orders from this number. Please try again later.");
  cache.put(key, String(attempts + 1), 600);
}

function parseRequest_(e) {
  if (e && e.postData && e.postData.contents) {
    try { return JSON.parse(e.postData.contents); }
    catch (error) { throw new Error("The request format was invalid."); }
  }
  return (e && e.parameter) || {};
}

function jsonOutput_(value) {
  // ContentService controls the response transport and redirects JSON output to
  // script.googleusercontent.com; Apps Script TextOutput cannot set arbitrary
  // CORS or Cache-Control headers.
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function cleanText_(value, maxLength) {
  return String(value == null ? "" : value).replace(/[<>\u0000-\u001F]/g, " ").trim().slice(0, maxLength);
}

function safeCell_(value) {
  const text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function normalizePhone_(value) { return String(value || "").replace(/\D/g, ""); }

function constantTimeEquals_(left, right) {
  left = String(left); right = String(right);
  let mismatch = left.length ^ right.length;
  const size = Math.max(left.length, right.length);
  for (let i = 0; i < size; i++) mismatch |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  return mismatch === 0;
}

function publicError_(error) {
  const message = String(error && error.message || "The request could not be completed.");
  if (/spreadsheet|sheet|authorization|service|quota|exception|permission/i.test(message)) {
    console.error("Fidget Orbs backend failure:", message);
    return "The order service could not save your request. Please try again shortly.";
  }
  return message;
}
