document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const products = Array.isArray(window.PRODUCTS) ? window.PRODUCTS : [];
  const config = window.FIDGET_ORDER_CONFIG || {};

  const form = document.getElementById("order-form");
  const productSelect = document.getElementById("product");
  const quantityInput = document.getElementById("quantity");
  const totalElement = document.getElementById("total");
  const status = document.getElementById("form-status");
  const submitButton = document.getElementById("submit-button");
  const successPanel = document.getElementById("success-panel");

  let submitting = false;
  let pendingIdempotencyKey = "";
  let pendingFingerprint = "";

  const money = value => new Intl.NumberFormat("en-ET", {
    style: "currency", currency: "ETB", maximumFractionDigits: 0
  }).format(value);

  document.querySelectorAll(".year").forEach(el => { el.textContent = new Date().getFullYear(); });

  document.querySelectorAll("[data-payment-instructions]").forEach(el => {
    const value = config.paymentInstructions?.[el.dataset.paymentInstructions];
    if (value) el.textContent = value;
  });

  // Copy buttons for the Telebirr number and CBE account.
  const copyValues = { "Telebirr": "943890927", "CBE": "1000780516805" };
  Object.entries(copyValues).forEach(([method, number]) => {
    const details = document.querySelector(`[data-payment-instructions="${method}"]`);
    if (!details) return;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Copy number";
    button.style.cssText = "display:block;margin-top:8px;padding:8px 12px;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer";
    button.addEventListener("click", async () => {
      details.closest("label").querySelector("input").checked = true;
      try {
        await navigator.clipboard.writeText(number);
        button.textContent = "Copied ✓";
      } catch (error) {
        button.textContent = "Copy manually: " + number;
      }
      setTimeout(() => { button.textContent = "Copy number"; }, 4000);
    });
    details.after(button);
  });

  function showStatus(message, isError = false) {
    status.className = isError ? "form-status error" : "form-status";
    status.textContent = message;
  }

  function selectedProduct() {
    return products.find(product => product.id === productSelect.value);
  }

  function updateTotal() {
    const product = selectedProduct();
    const quantity = Number(quantityInput.value);
    totalElement.textContent =
      product && Number.isInteger(quantity) && quantity >= 1 && quantity <= 20
        ? money(product.price * quantity)
        : "Select a product";
  }

  function updateSelectedProduct() {
    const product = selectedProduct();
    const name = document.getElementById("selected-name");
    const color = document.getElementById("selected-color");
    const price = document.getElementById("selected-price");
    const imageBox = document.getElementById("selected-image");

    imageBox.replaceChildren();

    if (!product) {
      name.textContent = "Choose a product";
      color.textContent = "Select a color";
      price.textContent = "500 ETB each";
      imageBox.textContent = "FO";
      updateTotal();
      return;
    }

    name.textContent = product.name;
    color.textContent = product.color;
    price.textContent = money(product.price) + " each";

    const image = document.createElement("img");
    image.srcset = `${product.mobileImage || product.image} 448w, ${product.image} 896w`;
    image.sizes = "76px";
    image.src = product.image;
    image.alt = product.name;
    image.width = product.width;
    image.height = product.height;
    image.loading = "lazy";
    image.decoding = "async";
    image.onerror = () => { imageBox.replaceChildren(); imageBox.textContent = "FO"; };
    imageBox.appendChild(image);

    updateTotal();
  }

  function loadProducts() {
    productSelect.replaceChildren(new Option("Choose a spinner", ""));
    products.forEach(product => {
      const soldOut = product.inStock === false;
      const option = new Option(`${product.name} — ${soldOut ? "Out of stock" : money(product.price)}`, product.id);
      option.disabled = soldOut;
      productSelect.add(option);
    });
    const item = new URLSearchParams(location.search).get("item");
    if (item && products.some(product => product.id === item && product.inStock !== false)) productSelect.value = item;
    updateSelectedProduct();
  }

  function makeKey() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  }

  function endpointReady() {
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(config.webAppUrl || "");
  }

  // JSONP: loads the Apps Script URL as a <script>; no CORS or iframe needed.
  function jsonp(params, timeoutMs) {
    return new Promise((resolve, reject) => {
      const cb = "fo_cb_" + Date.now() + "_" + Math.random().toString(36).slice(2);
      const url = new URL(config.webAppUrl);
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
      url.searchParams.set("callback", cb);

      const script = document.createElement("script");
      let done = false;

      const cleanup = () => {
        clearTimeout(timer);
        window[cb] = () => {};      // ignore any late response
        script.remove();
      };

      window[cb] = data => {
        if (done) return;
        done = true;
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error("Could not reach the order service."));
      };

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        cleanup();
        reject(new Error("No confirmation received. Your order may have been saved."));
      }, timeoutMs || 30000);

      script.src = url.toString();
      document.head.appendChild(script);
    });
  }

  function showSavedOrder(order) {
    if (!order || !order.orderId || order.total == null) {
      throw new Error("The server returned an incomplete confirmation.");
    }
    document.getElementById("success-order-id").textContent = order.orderId;
    document.getElementById("success-message").textContent =
      order.message || "Your order was saved successfully.";
    document.getElementById("track-order-link").href =
      `track.html?orderId=${encodeURIComponent(order.orderId)}`;
    form.hidden = true;
    successPanel.hidden = false;
  }

  productSelect.addEventListener("change", updateSelectedProduct);
  quantityInput.addEventListener("input", updateTotal);
  loadProducts();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitting) return;
    if (!form.reportValidity()) return;

    if (!endpointReady()) {
      showStatus("The order service is not configured yet.", true);
      return;
    }

    const product = selectedProduct();
    const quantity = Number(quantityInput.value);
    const payment = form.querySelector('input[name="paymentMethod"]:checked');
    const locationField = document.getElementById("order-location");
    const customerName = form.elements.customerName.value.trim();
    const phone = form.elements.phone.value.trim();

    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 20 ||
        !payment || !locationField.value || !customerName || !phone) {
      showStatus("Check your product, quantity, contact details, location and payment method.", true);
      return;
    }

    const payload = {
      action: "createOrder",
      customerName,
      phone,
      productId: product.id,
      quantity,
      location: locationField.value,
      paymentMethod: payment.value,
      website: form.elements.website ? form.elements.website.value : ""
    };

    // Same details => same key, so a retry can never create a duplicate.
    const fingerprint = JSON.stringify(payload);
    if (!pendingIdempotencyKey || pendingFingerprint !== fingerprint) {
      pendingIdempotencyKey = makeKey();
      pendingFingerprint = fingerprint;
    }
    payload.idempotencyKey = pendingIdempotencyKey;

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "Saving your order…";
    showStatus("Sending your order securely…");

    try {
      const result = await jsonp(payload, 30000);
      if (!result || !result.ok) throw new Error((result && result.error) || "The order could not be saved.");
      showSavedOrder(result.order);
      pendingIdempotencyKey = "";
      pendingFingerprint = "";
      showStatus("");
    } catch (error) {
      showStatus(`${error.message} Retrying is safe: it won't create a duplicate order.`, true);
    } finally {
      submitting = false;
      submitButton.disabled = false;
      submitButton.innerHTML = 'Submit order <span>↗</span>';
    }
  });
});
