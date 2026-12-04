(function () {
  const config = window.FIDGET_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  const loading = document.getElementById("tracking-loading");
  const error = document.getElementById("tracking-error");
  const details = document.getElementById("tracking-details");
  document.querySelectorAll(".year").forEach(el => el.textContent = new Date().getFullYear());

  function fail(message) { loading.hidden = true; error.hidden = false; error.textContent = message; }
  if (!id) return fail("No order ID was provided. Open the personal order link you received after submitting your order.");
  if (!config.apiUrl) return fail("Order tracking is not connected yet. Please contact us with your order number.");

  const callbackName = "fidgetOrderCallback";
  const script = document.createElement("script");
  const timeout = setTimeout(() => { cleanup(); fail("Could not load this order. Please try again later."); }, 20000);
  function cleanup() { clearTimeout(timeout); delete window[callbackName]; script.remove(); }
  window[callbackName] = data => {
    cleanup();
    if (!data || !data.ok) return fail(data && data.error ? data.error : "Order not found.");
    const o = data.order;
    document.getElementById("tracking-status").textContent = o.status;
    document.getElementById("tracking-id").textContent = o.orderId;
    document.getElementById("tracking-product").textContent = o.product;
    document.getElementById("tracking-quantity").textContent = o.quantity;
    document.getElementById("tracking-total").textContent = o.total;
    document.getElementById("tracking-payment").textContent = o.paymentMethod;
    document.getElementById("tracking-payment-status").textContent = o.paymentStatus;
    document.getElementById("tracking-date").textContent = o.createdAt;
    loading.hidden = true; details.hidden = false;
  };
  const src = new URL(config.apiUrl);
  src.searchParams.set("action", "getOrder");
  src.searchParams.set("id", id);
  src.searchParams.set("callback", callbackName);
  script.src = src.toString();
  script.onerror = () => { cleanup(); fail("Could not connect to the order system."); };
  document.body.appendChild(script);
})();