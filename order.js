
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("order-form");
  const productSelect = document.getElementById("product");
  const quantityInput = document.getElementById("quantity");
  const totalElement = document.getElementById("order-total");
  const statusElement = document.getElementById("form-status");
  const submitButton = document.getElementById("submit-button");

  const config = window.FIDGET_ORDER_CONFIG;
  const products = window.PRODUCTS || [];

  if (!form || !config || !products.length) {
    console.error("Order form configuration or products are missing.");
    return;
  }

  function getSelectedProduct() {
    return products.find(
      product => product.id === productSelect.value
    );
  }

  function updateTotal() {
    const product = getSelectedProduct();
    const quantity = Math.max(1, Number(quantityInput.value) || 1);

    if (!product) {
      if (totalElement) totalElement.textContent = "0 ETB";
      return;
    }

    const total = product.price * quantity;

    if (totalElement) {
      totalElement.textContent = total.toLocaleString() + " ETB";
    }
  }

  productSelect.addEventListener("change", updateTotal);
  quantityInput.addEventListener("input", updateTotal);

  form.addEventListener("submit", event => {
    event.preventDefault();

    const product = getSelectedProduct();
    const quantity = Number(quantityInput.value);

    const payment = form.querySelector(
      'input[name="paymentMethod"]:checked'
    );

    const location = document.getElementById("order-location");

    if (!product) {
      statusElement.textContent = "Please select a product.";
      return;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      statusElement.textContent = "Please enter a valid quantity.";
      return;
    }

    if (!payment) {
      statusElement.textContent = "Please select a payment method.";
      return;
    }

    if (!location || !location.value) {
      statusElement.textContent = "Please select your location.";
      return;
    }

    const values = {
      name: form.elements.customerName.value.trim(),
      phone: form.elements.phone.value.trim(),
      product: product.name,
      quantity: String(quantity),
      location: location.value,
      paymentMethod: payment.value
    };

    if (!values.name || !values.phone) {
      statusElement.textContent =
        "Please enter your name and phone number.";
      return;
    }

    if (!config.formResponseUrl || !config.entries) {
      statusElement.textContent =
        "The order form is not configured correctly.";
      return;
    }

    const iframe = document.createElement("iframe");
    iframe.name = "google-form-submit";
    iframe.style.display = "none";
    document.body.appendChild(iframe);

    const googleForm = document.createElement("form");
    googleForm.method = "POST";
    googleForm.action = config.formResponseUrl;
    googleForm.target = iframe.name;
    googleForm.style.display = "none";

    Object.entries(values).forEach(([key, value]) => {
      const entryId = config.entries[key];

      if (!entryId) return;

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = entryId;
      input.value = value;

      googleForm.appendChild(input);
    });

    document.body.appendChild(googleForm);

    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";
    statusElement.textContent = "Sending your order...";

    iframe.addEventListener("load", () => {
      statusElement.textContent =
        "Your order has been sent. Please contact us if you do not receive a confirmation.";

      form.reset();
      updateTotal();

      submitButton.disabled = false;
      submitButton.textContent = "Place Order";

      googleForm.remove();
      iframe.remove();
    }, { once: true });

    googleForm.submit();
  });

  updateTotal();
});

