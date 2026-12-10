
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const products = Array.isArray(window.PRODUCTS)
    ? window.PRODUCTS : [];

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
    style: "currency",
    currency: "ETB",
    maximumFractionDigits: 0
  }).format(value);

  document.querySelectorAll(".year").forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  document.querySelectorAll("[data-payment-instructions]").forEach(el => {
    const value =
      config.paymentInstructions?.[el.dataset.paymentInstructions];

    if (value) el.textContent = value;
  });

  function showStatus(message, isError = false) {
    status.className = isError
      ? "form-status error"
      : "form-status";

    status.textContent = message;
  }

  function selectedProduct() {
    return products.find(
      product => product.id === productSelect.value
    );
  }

  function updateTotal() {
    const product = selectedProduct();
    const quantity = Number(quantityInput.value);

    totalElement.textContent =
      product &&
      Number.isInteger(quantity) &&
      quantity >= 1 &&
      quantity <= 20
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

    image.srcset =
      `${product.mobileImage || product.image} 448w, ${product.image} 896w`;

    image.sizes = "76px";
    image.src = product.image;
    image.alt = product.name;
    image.width = product.width;
    image.height = product.height;
    image.loading = "lazy";
    image.decoding = "async";

    image.onerror = () => {
      imageBox.replaceChildren();
      imageBox.textContent = "FO";
    };

    imageBox.appendChild(image);

    updateTotal();
  }

  function loadProducts() {
    productSelect.replaceChildren(
      new Option("Choose a spinner", "")
    );

    products.forEach(product => {
      productSelect.add(
        new Option(
          `${product.name} — ${money(product.price)}`,
          product.id
        )
      );
    });

    const item =
      new URLSearchParams(location.search).get("item");

    if (item && products.some(product => product.id === item)) {
      productSelect.value = item;
    }

    updateSelectedProduct();
  }

  function makeKey() {
    if (crypto.randomUUID) {
      return crypto.randomUUID();
    }

    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);

    return Array.from(
      bytes,
      byte => byte.toString(16).padStart(2, "0")
    ).join("");
  }

  function endpointReady() {
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/
      .test(config.webAppUrl || "");
  }

  function showSavedOrder(order) {
    if (!order || !order.orderId || order.total == null) {
      throw new Error("The server returned an incomplete confirmation.");
    }

    document.getElementById("success-order-id").textContent =
      order.orderId;

    document.getElementById("success-message").textContent =
      order.message || "Your order was saved successfully.";

    document.getElementById("track-order-link").href =
      `track.html?orderId=${encodeURIComponent(order.orderId)}`;

    form.hidden = true;
    successPanel.hidden = false;
  }

  // Create hidden iframe for Apps Script responses.
  const iframe = document.createElement("iframe");

  iframe.name = "fidget-order-frame";
  iframe.title = "Order submission";
  iframe.style.display = "none";

  document.body.appendChild(iframe);

  function submitThroughIframe(payload) {

    return new Promise((resolve, reject) => {

      const requestId = makeKey();
      payload.requestId = requestId;

      const hiddenForm = document.createElement("form");

      hiddenForm.method = "POST";
      hiddenForm.action = config.webAppUrl;
      hiddenForm.target = iframe.name;
      hiddenForm.enctype = "application/x-www-form-urlencoded";
      hiddenForm.acceptCharset = "UTF-8";
      hiddenForm.style.display = "none";

      Object.entries(payload).forEach(([key, value]) => {

        const input = document.createElement("input");

        input.type = "hidden";
        input.name = key;
        input.value = String(value);

        hiddenForm.appendChild(input);

      });

      document.body.appendChild(hiddenForm);

      let finished = false;

      const cleanup = () => {
        window.removeEventListener("message", onMessage);
        clearTimeout(timer);
        hiddenForm.remove();
      };

      const finish = (callback, value) => {
        if (finished) return;

        finished = true;
        cleanup();
        callback(value);
      };

      function onMessage(event) {

        if (event.source !== iframe.contentWindow) return;

        const message = event.data;

        if (!message || message.type !== "fidget-orbs-response") {
          return;
        }

        const data = message.data;

        if (!data || data.requestId !== requestId) return;

        if (!data.ok) {
          finish(reject, new Error(data.error || "Order could not be saved."));
          return;
        }

        finish(resolve, data);

      }

      window.addEventListener("message", onMessage);

      const timer = setTimeout(() => {
        finish(
          reject,
          new Error(
            "No confirmation received. Your order may have reached the server. Retry safely."
          )
        );
      }, 30000);

      try {
        hiddenForm.submit();
      } catch (error) {
        finish(reject, error);
      }

    });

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

    const payment =
      form.querySelector('input[name="paymentMethod"]:checked');

    const locationField =
      document.getElementById("order-location");

    const customerName =
      form.elements.customerName.value.trim();

    const phone =
      form.elements.phone.value.trim();

    if (
      !product ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20 ||
      !payment ||
      !locationField.value ||
      !customerName ||
      !phone
    ) {
      showStatus(
        "Check your product, quantity, contact details, location and payment method.",
        true
      );
      return;
    }

    const payload = {
      action: "createOrder",
      customerName: customerName,
      phone: phone,
      productId: product.id,
      productName: product.name,
      quantity: quantity,
      unitPrice: product.price,
      totalPrice: product.price * quantity,
      location: locationField.value,
      paymentMethod: payment.value,
      website: form.elements.website.value
    };

    const fingerprint = JSON.stringify(payload);

    if (
      !pendingIdempotencyKey ||
      pendingFingerprint !== fingerprint
    ) {
      pendingIdempotencyKey = makeKey();
      pendingFingerprint = fingerprint;
    }

    payload.idempotencyKey = pendingIdempotencyKey;

    submitting = true;

    submitButton.disabled = true;
    submitButton.textContent = "Saving your order…";

    showStatus("Sending your order securely…");

    try {

      const result = await submitThroughIframe(payload);

      showSavedOrder(result.order);

      pendingIdempotencyKey = "";
      pendingFingerprint = "";

      showStatus("");

    } catch (error) {

      showStatus(
        `${error.message} Your retry will use the same request key to prevent duplicate orders.`,
        true
      );

    } finally {

      submitting = false;

      submitButton.disabled = false;
      submitButton.innerHTML =
        'Submit order <span>↗</span>';

    }

  });

});

