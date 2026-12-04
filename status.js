
(function () {
  const config = window.FIDGET_CONFIG || {};

  const loading = document.getElementById("tracking-loading");
  const error = document.getElementById("tracking-error");
  const details = document.getElementById("tracking-details");

  document.querySelectorAll(".year").forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  function showError(message) {
    loading.hidden = true;
    details.hidden = true;
    error.hidden = false;
    error.textContent = message;
  }

  const orderId = new URLSearchParams(location.search).get("id");

  if (!orderId) {
    showError("No order number was provided.");
    return;
  }

  if (!config.apiUrl) {
    showError("Order tracking is not configured yet.");
    return;
  }

  const frame = document.createElement("iframe");

  frame.name = "tracking-frame";
  frame.hidden = true;

  document.body.appendChild(frame);

  let finished = false;

  function cleanup() {
    window.removeEventListener("message", onMessage);
    clearTimeout(timeout);
    frame.remove();
  }

  function onMessage(event) {
    if (event.source !== frame.contentWindow) return;

    if (
      !event.data ||
      event.data.type !== "fidget-orbs-status"
    ) return;

    const result = event.data.data;

    if (finished) return;
    finished = true;

    cleanup();

    if (!result || !result.ok) {
      showError(result?.error || "Could not retrieve your order.");
      return;
    }

    const order = result.order;

    document.getElementById("tracking-id").textContent =
      order.orderId;

    document.getElementById("tracking-product").textContent =
      order.product;

    document.getElementById("tracking-quantity").textContent =
      order.quantity;

    document.getElementById("tracking-total").textContent =
      new Intl.NumberFormat("en-ET", {
        style: "currency",
        currency: config.currency || "ETB",
        maximumFractionDigits: 0
      }).format(Number(order.total));

    document.getElementById("tracking-payment").textContent =
      order.paymentMethod;

    document.getElementById("tracking-status").textContent =
      order.status;

    document.getElementById("tracking-payment-status").textContent =
      order.paymentStatus;

    const date = new Date(order.date);

    document.getElementById("tracking-date").textContent =
      isNaN(date.getTime())
        ? order.date
        : date.toLocaleString();

    loading.hidden = true;
    error.hidden = true;
    details.hidden = false;
  }

  window.addEventListener("message", onMessage);

  const timeout = setTimeout(() => {
    if (finished) return;
    finished = true;
    cleanup();

    showError("Order lookup timed out. Please try again.");
  }, 30000);

  const url = new URL(config.apiUrl);

  url.searchParams.set("action", "getOrder");
  url.searchParams.set("id", orderId);

  frame.src = url.toString();

})();
