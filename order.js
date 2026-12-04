
(function () {
  const config = window.FIDGET_CONFIG || {};
  const products = window.PRODUCTS || [];

  const form = document.getElementById("order-form");
  if (!form) return;

  const productSelect = document.getElementById("product");
  const quantityInput = document.getElementById("quantity");
  const proofInput = document.getElementById("payment-proof");
  const status = document.getElementById("form-status");
  const submitButton = document.getElementById("submit-button");

  let pending = false;
  let timeoutId;

  const money = n =>
    new Intl.NumberFormat("en-ET", {
      style: "currency",
      currency: config.currency || "ETB",
      maximumFractionDigits: 0
    }).format(n);

  const esc = s =>
    String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);

  // Populate products
  productSelect.innerHTML =
    '<option value="">Choose a spinner</option>' +
    products.map(p =>
      `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(p.color)}</option>`
    ).join("");

  // Payment details
  document.getElementById("telebirr-detail").textContent =
    config.telebirrDisplay || "Ask us for Telebirr details";

  document.getElementById("cbe-detail").textContent =
    config.cbeDisplay || "Ask us for CBE details";

  function selected() {
    return products.find(p => p.id === productSelect.value);
  }

  // Update product summary
  function updateSummary() {
    const p = selected();

    const qty = Math.min(
      20,
      Math.max(1, Number(quantityInput.value) || 1)
    );

    document.getElementById("selected-name").textContent =
      p ? p.name : "Choose a product";

    document.getElementById("selected-color").textContent =
      p ? p.color : "Select a design and color";

    document.getElementById("selected-price").textContent =
      p && Number(p.price) > 0
        ? money(p.price) + " each"
        : "Price not configured";

    document.getElementById("total").textContent =
      p && Number(p.price) > 0
        ? money(p.price * qty)
        : "Set product prices";

    const box = document.getElementById("selected-image");

    box.replaceChildren();

    if (p && p.image) {
      const img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;

      img.onerror = () => {
        box.textContent = "FO";
      };

      box.appendChild(img);
    } else {
      box.textContent = "FO";
    }
  }

  productSelect.addEventListener("change", updateSummary);

  quantityInput.addEventListener("input", updateSummary);

  // Allow links from product collection
  const params = new URLSearchParams(location.search);

  if (
    params.has("item") &&
    products.some(p => p.id === params.get("item"))
  ) {
    productSelect.value = params.get("item");
  }

  updateSummary();

  document.querySelectorAll(".year").forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  function showError(message) {
    status.className = "form-status error";
    status.textContent = message;
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        return reject(new Error("Please select an image file."));
      }

      if (file.size > (config.maxUploadBytes || 3145728)) {
        return reject(new Error("The screenshot must be 3 MB or smaller."));
      }

      const reader = new FileReader();

      reader.onload = () => {
        resolve({
          data: String(reader.result).split(",")[1],
          mimeType: file.type,
          fileName: file.name
        });
      };

      reader.onerror = () => {
        reject(new Error("Could not read the screenshot."));
      };

      reader.readAsDataURL(file);
    });
  }

  // Submit using hidden iframe
  function sendViaHiddenFrame(payload) {
    return new Promise((resolve, reject) => {
      if (!config.apiUrl || !/\/exec(?:\?|$)/.test(config.apiUrl)) {
        return reject(
          new Error("Add your deployed Google Apps Script URL to config.js.")
        );
      }

      const frame = document.getElementById("submit-frame");

      if (!frame) {
        return reject(new Error("Order submission frame is missing."));
      }

      const formPost = document.createElement("form");

      formPost.method = "POST";
      formPost.action = config.apiUrl;
      formPost.target = "submit-frame";
      formPost.enctype = "application/x-www-form-urlencoded";

      Object.entries(payload).forEach(([key, value]) => {
        const input = document.createElement("input");

        input.type = "hidden";
        input.name = key;
        input.value = String(value ?? "");

        formPost.appendChild(input);
      });

      let finished = false;

      function cleanup() {
        window.removeEventListener("message", onMessage);
        clearTimeout(timeoutId);
        formPost.remove();
      }

      function finish(callback, value) {
        if (finished) return;

        finished = true;
        cleanup();
        callback(value);
      }

      function onMessage(event) {
        // Only accept messages from our own page.
        if (event.source !== frame.contentWindow) return;

        if (!event.data || event.data.type !== "fidget-orbs-response") {
          return;
        }

        finish(resolve, event.data.data);
      }

      window.addEventListener("message", onMessage);

      timeoutId = setTimeout(() => {
        finish(
          reject,
          new Error("The server did not respond. Please try again.")
        );
      }, 60000);

      document.body.appendChild(formPost);

      formPost.submit();
    });
  }

  // Submit order
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (pending) return;

    status.className = "form-status";

    if (!form.reportValidity()) return;

    const p = selected();

    if (!p) {
      return showError("Please choose a product.");
    }

    if (!(Number(p.price) > 0)) {
      return showError("This product does not have a price yet.");
    }

    const quantity = Number(quantityInput.value);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return showError("Quantity must be between 1 and 20.");
    }

    const file = proofInput.files[0];

    if (!file) {
      return showError("Please upload your payment screenshot.");
    }

    pending = true;
    submitButton.disabled = true;
    submitButton.textContent = "Submitting order…";

    try {
      status.textContent = "Preparing payment screenshot…";

      const proof = await compressImage(file);

      const data = {
        action: "createOrder",

        customerName: form.elements.customerName.value.trim(),
        phone: form.elements.phone.value.trim(),

        productId: p.id,
        product: p.name + " - " + p.color,

        quantity: quantity,
        unitPrice: Number(p.price),
        total: Number(p.price) * quantity,

        notes: form.elements.notes.value.trim(),

        paymentMethod: form.elements.paymentMethod.value,

        proofData: proof.data,
        proofMimeType: proof.mimeType,
        proofFileName: proof.fileName
      };

      status.textContent = "Sending your order to Google Sheets…";

      const result = await sendViaHiddenFrame(data);

      if (!result || !result.ok) {
        throw new Error(
          result && result.error
            ? result.error
            : "The order could not be submitted."
        );
      }

      // Show success only after server confirmation
      form.hidden = true;

      document.getElementById("success-panel").hidden = false;

      document.getElementById("success-order-id").textContent =
        result.orderId;

      const url = new URL("order-status.html", location.href);

      url.searchParams.set("id", result.orderId);

      document.getElementById("tracking-link").href =
        url.toString();

    } catch (err) {
      showError(err.message || "Something went wrong. Please try again.");

      pending = false;

      submitButton.disabled = false;

      submitButton.innerHTML =
        'Submit order <span>↗</span>';
    }
  });

})();
