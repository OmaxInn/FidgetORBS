
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const products = window.PRODUCTS || [];
  const config = window.FIDGET_ORDER_CONFIG || {};
  const entries = config.entries || {};

  const form = document.getElementById("order-form");
  const productSelect = document.getElementById("product");
  const quantityInput = document.getElementById("quantity");
  const totalElement = document.getElementById("total");
  const status = document.getElementById("form-status");
  const submitButton = document.getElementById("submit-button");

  if (!form || !productSelect || !quantityInput) {
    console.error("Fidget Orbs: Order form elements are missing.");
    return;
  }

  // Currency formatting
  const money = amount =>
    new Intl.NumberFormat("en-ET", {
      style: "currency",
      currency: "ETB",
      maximumFractionDigits: 0
    }).format(amount);

  // Populate products
  function loadProducts() {
    productSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a spinner";
    productSelect.appendChild(placeholder);

    if (!Array.isArray(products) || products.length === 0) {
      placeholder.textContent = "Products unavailable";
      console.error("Fidget Orbs: PRODUCTS array is empty or missing.");
      return;
    }

    products.forEach(product => {
      const option = document.createElement("option");

      option.value = product.id;
      option.textContent =
        `${product.name} — ${product.color} — ${money(product.price)}`;

      productSelect.appendChild(option);
    });

    // Allow direct product links
    const params = new URLSearchParams(window.location.search);
    const item = params.get("item");

    if (item && products.some(product => product.id === item)) {
      productSelect.value = item;
    }
  }

  function getProduct() {
    return products.find(
      product => product.id === productSelect.value
    );
  }

  // Update selected product preview
  function updateProduct() {
    const product = getProduct();

    const name = document.getElementById("selected-name");
    const color = document.getElementById("selected-color");
    const price = document.getElementById("selected-price");
    const imageBox = document.getElementById("selected-image");

    if (!product) {
      name.textContent = "Choose a product";
      color.textContent = "Select a design and color";
      price.textContent = "Price not available";
      imageBox.replaceChildren();
      imageBox.textContent = "FO";

      updateTotal();
      return;
    }

    name.textContent = product.name;
    color.textContent = product.color;
    price.textContent = money(product.price) + " each";

    imageBox.replaceChildren();

    if (product.image) {
      const img = document.createElement("img");

      img.src = product.image;
      img.alt = product.name;
      img.loading = "lazy";

      img.onerror = () => {
        imageBox.replaceChildren();
        imageBox.textContent = "FO";
      };

      imageBox.appendChild(img);
    } else {
      imageBox.textContent = "FO";
    }

    updateTotal();
  }

  // Calculate order total
  function updateTotal() {
    const product = getProduct();
    const quantity = Number(quantityInput.value);

    if (!product || !Number.isFinite(quantity) ||
        quantity < 1 || quantity > 20) {
      totalElement.textContent = "Select a product";
      return;
    }

    totalElement.textContent = money(product.price * quantity);
  }

  // Status messages
  function showError(message) {
    status.className = "form-status error";
    status.textContent = message;
  }

  function showStatus(message) {
    status.className = "form-status";
    status.textContent = message;
  }

  // Validate Google Form configuration
  function isConfigured() {
    const requiredFields = [
      "name",
      "phone",
      "product",
      "quantity",
      "location",
      "paymentMethod"
    ];

    return (
      /^https:\/\/docs\.google\.com\/forms\/d\/e\/[^/]+\/formResponse$/
        .test(config.formResponseUrl || "") &&
      requiredFields.every(key =>
        /^entry\.\d+$/.test(entries[key] || "")
      )
    );
  }

  // Product and quantity listeners
  productSelect.addEventListener("change", updateProduct);
  quantityInput.addEventListener("input", updateTotal);

  // Update year
  document.querySelectorAll(".year").forEach(element => {
    element.textContent = new Date().getFullYear();
  });

  // Load initial products
  loadProducts();
  updateProduct();

  // Submit order
  form.addEventListener("submit", event => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    if (!isConfigured()) {
      showError("Order form configuration is incomplete.");
      return;
    }

    const product = getProduct();
    const quantity = Number(quantityInput.value);

    const payment = form.querySelector(
      'input[name="paymentMethod"]:checked'
    );

    const location = document.getElementById("order-location");

    if (!product) {
      showError("Please select a spinner.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      showError("Quantity must be between 1 and 20.");
      return;
    }

    if (!payment) {
      showError("Please select a payment method.");
      return;
    }

    if (!location || !location.value) {
      showError("Please select your location.");
      return;
    }

    const values = {
      name: form.elements.customerName.value.trim(),
      phone: form.elements.phone.value.trim(),
      product: `${product.name} — ${product.color}`,
      quantity: String(quantity),
      location: location.value,
      paymentMethod: payment.value
    };

    if (!values.name || !values.phone) {
      showError("Please complete your name and phone number.");
      return;
    }

    const iframe = document.getElementById("submit-frame");

    if (!iframe) {
      showError("Order submission frame is missing.");
      return;
    }

    // Build Google Forms submission
    const post = document.createElement("form");

    post.method = "POST";
    post.action = config.formResponseUrl;
    post.target = iframe.name;
    post.acceptCharset = "UTF-8";
    post.hidden = true;

    Object.entries(values).forEach(([key, value]) => {
      const input = document.createElement("input");

      input.type = "hidden";
      input.name = entries[key];
      input.value = value;

      post.appendChild(input);
    });

    let submitted = false;
    let timeout;

    function cleanup() {
      iframe.removeEventListener("load", onLoad);
      window.clearTimeout(timeout);
      post.remove();
    }

    function onLoad() {
      if (submitted) return;

      submitted = true;
      cleanup();

      form.hidden = true;
      document.getElementById("success-panel").hidden = false;

      submitButton.disabled = false;
    }

    if (window._fidgetOrderPending) return;

    window._fidgetOrderPending = true;
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
    showStatus("Sending your order...");

    iframe.addEventListener("load", onLoad);

    document.body.appendChild(post);
    post.submit();

    timeout = window.setTimeout(() => {
      if (submitted) return;

      cleanup();

      window._fidgetOrderPending = false;
      submitButton.disabled = false;
      submitButton.innerHTML = 'Submit order <span>↗</span>';

      showError(
        "We could not confirm the submission. Check your order sheet before trying again."
      );
    }, 20000);
  });
});

