
(function () {
  const config = window.FIDGET_ORDER_CONFIG || {};
  const entries = config.entries || {};
  const products = window.PRODUCTS || [];

  const form = document.getElementById("order-form");
  if (!form) return;

  const productSelect = document.getElementById("product");
  const quantityInput = document.getElementById("quantity");
  const status = document.getElementById("form-status");
  const submitButton = document.getElementById("submit-button");

  let pending = false;

  const money = n => new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
    maximumFractionDigits: 0
  }).format(n);

  const esc = s => String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);

  // Load products
  productSelect.innerHTML =
    '<option value="">Choose a spinner</option>' +
    products.map(p =>
      `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(p.color)}</option>`
    ).join("");

  function selected() {
    return products.find(p => p.id === productSelect.value);
  }

  // Update product summary and total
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

  // Allow product selection from URL
  const params = new URLSearchParams(location.search);

  if (params.has("item") &&
      products.some(p => p.id === params.get("item"))) {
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

  function configured() {
    return (
      /^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/formResponse$/
        .test(config.formResponseUrl || "") &&
      [
        "name",
        "phone",
        "product",
        "quantity",
        "paymentMethod",
        "deliveryOption"
      ].every(key =>
        /^entry\.\d+$/.test(entries[key] || "")
      )
    );
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (pending) return;

    status.className = "form-status";

    if (!form.reportValidity()) return;

    if (!configured()) {
      return showError(
        "Online ordering is not configured. Please contact us."
      );
    }

    const p = selected();

    if (!p) {
      return showError("Please choose a spinner.");
    }

    const quantity = Number(quantityInput.value);

    if (!Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20) {
      return showError("Quantity must be between 1 and 20.");
    }

    const frame = document.getElementById("submit-frame");

    if (!frame) {
      return showError("Order submission is unavailable.");
    }

    const paymentMethod =
      form.querySelector('input[name="paymentMethod"]:checked');

    const deliveryOption =
      document.getElementById("delivery-option");

    if (!paymentMethod || !deliveryOption) {
      return showError("Please complete all order details.");
    }

    const values = {
      name: form.elements.customerName.value.trim(),
      phone: form.elements.phone.value.trim(),
      product: `${p.name} — ${p.color}`,
      quantity: String(quantity),
      paymentMethod: paymentMethod.value,
      deliveryOption: deliveryOption.value
    };

    pending = true;
    submitButton.disabled = true;
    submitButton.textContent = "Sending order…";

    status.textContent = "Submitting your order…";

    // Build a hidden form that submits directly to Google Forms.
    const post = document.createElement("form");

    post.method = "POST";
    post.action = config.formResponseUrl;
    post.target = frame.name;
    post.acceptCharset = "UTF-8";
    post.hidden = true;

    Object.entries(values).forEach(([key, value]) => {
      const input = document.createElement("input");

      input.type = "hidden";
      input.name = entries[key];
      input.value = value;

      post.appendChild(input);
    });

    let completed = false;

    function cleanup() {
      frame.removeEventListener("load", onLoad);
      post.remove();
    }

    function onLoad() {
      if (completed) return;

      completed = true;
      cleanup();

      pending = false;

      form.hidden = true;

      document.getElementById("success-panel").hidden = false;
    }

    frame.addEventListener("load", onLoad);

    document.body.appendChild(post);

    post.submit();

    // Handle a failed submission.
    window.setTimeout(() => {
      if (completed) return;

      cleanup();

      pending = false;

      submitButton.disabled = false;
      submitButton.innerHTML = 'Submit order <span>↗</span>';

      showError(
        "We could not confirm submission. Please try again."
      );
    }, 20000);
  });

})();
