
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
  const iframe = document.getElementById("submit-frame");
  const successPanel = document.getElementById("success-panel");

  if (!form || !productSelect || !quantityInput || !iframe) {
    console.error("Fidget Orbs: Required order elements are missing.");
    return;
  }

  const money = amount =>
    new Intl.NumberFormat("en-ET", {
      style: "currency",
      currency: "ETB",
      maximumFractionDigits: 0
    }).format(amount);

  let submitting = false;

  function showError(message) {
    status.className = "form-status error";
    status.textContent = message;
  }

  function showStatus(message) {
    status.className = "form-status";
    status.textContent = message;
  }

  function getProduct() {
    return products.find(
      product => product.id === productSelect.value
    );
  }

  function updateTotal() {
    const product = getProduct();
    const quantity = Number(quantityInput.value);

    if (!product || !Number.isInteger(quantity) ||
        quantity < 1 || quantity > 20) {
      totalElement.textContent = "Select a product";
      return;
    }

    totalElement.textContent = money(product.price * quantity);
  }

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

  function loadProducts() {
    productSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Choose a spinner";
    productSelect.appendChild(placeholder);

    if (!Array.isArray(products) || products.length === 0) {
      placeholder.textContent = "Products unavailable";
      console.error("Fidget Orbs: Products are missing.");
      return;
    }

    products.forEach(product => {
      const option = document.createElement("option");
      option.value = product.id;
      option.textContent =
        `${product.name} — ${money(product.price)}`;

      productSelect.appendChild(option);
    });

    const item = new URLSearchParams(location.search).get("item");

    if (item && products.some(product => product.id === item)) {
      productSelect.value = item;
    }
  }

  function isConfigured() {
    const required = [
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
      required.every(key =>
        /^entry\.\d+$/.test(entries[key] || "")
      )
    );
  }

  productSelect.addEventListener("change", updateProduct);
  quantityInput.addEventListener("input", updateTotal);

  document.querySelectorAll(".year").forEach(element => {
    element.textContent = new Date().getFullYear();
  });

  loadProducts();
  updateProduct();

  form.addEventListener("submit", event => {
    event.preventDefault();

    if (submitting) return;
    if (!form.reportValidity()) return;

    if (!isConfigured()) {
      showError("Your Google Forms configuration is incomplete.");
      return;
    }

    const product = getProduct();
    const quantity = Number(quantityInput.value);
    const payment = form.querySelector(
      'input[name="paymentMethod"]:checked'
    );
    const location = document.getElementById("order-location");

    if (!product) {
      showError("Please select a product.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      showError("Quantity must be between 1 and 20.");
      return;
    }

    if (!payment || !location.value) {
      showError("Please select your payment method and location.");
      return;
    }

    const values = {
      name: form.elements.customerName.value.trim(),
      phone: form.elements.phone.value.trim(),

      // Important: send the exact Google Forms product choice.
      product: product.name,

      quantity: String(quantity),
      location: location.value,
      paymentMethod: payment.value
    };

    if (!values.name || !values.phone) {
      showError("Please enter your name and phone number.");
      return;
    }

    const post = document.createElement("form");
    post.method = "POST";
    post.action = config.formResponseUrl;
    post.target = iframe.name;
    post.acceptCharset = "UTF-8";
    post.style.display = "none";

    Object.entries(values).forEach(([key, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = entries[key];
      input.value = value;
      post.appendChild(input);
    });

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
    showStatus("Sending your order...");

    let completed = false;

    function cleanup() {
      iframe.removeEventListener("load", onLoad);
      clearTimeout(timeout);
      post.remove();
    }

    function onLoad() {
      if (completed) return;

      completed = true;
      cleanup();

      submitting = false;

      form.hidden = true;
      successPanel.hidden = false;

      submitButton.disabled = false;
    }

    iframe.addEventListener("load", onLoad);

    document.body.appendChild(post);

    let timeout = setTimeout(() => {
      if (completed) return;

      completed = true;
      cleanup();

      submitting = false;
      submitButton.disabled = false;
      submitButton.innerHTML = 'Submit order <span>↗</span>';

      showError(
        "We could not confirm the response. Please check your Google Sheet before submitting again."
      );
    }, 20000);

    try {
      post.submit();
    } catch (error) {
      completed = true;
      cleanup();

      submitting = false;
      submitButton.disabled = false;
      submitButton.innerHTML = 'Submit order <span>↗</span>';

      console.error("Fidget Orbs submission error:", error);
      showError("There was a problem sending your order. Please try again.");
    }
  });
});

