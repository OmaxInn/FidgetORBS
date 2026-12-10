document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const config = window.FIDGET_ORDER_CONFIG || {};
  const form = document.getElementById("track-form");
  const button = document.getElementById("track-submit");
  const message = document.getElementById("track-message");
  const resultPanel = document.getElementById("track-result");

  document.querySelectorAll(".year").forEach(el => { el.textContent = new Date().getFullYear(); });

  function setMessage(text, error = false) {
    message.className = error ? "form-status error" : "form-status";
    message.textContent = text;
  }

  function showOrder(order) {
    const fields = {
      "result-id": order.orderId,
      "result-product": order.product,
      "result-quantity": order.quantity,
      "result-total": new Intl.NumberFormat("en-ET", {
        style: "currency", currency: "ETB", maximumFractionDigits: 0
      }).format(Number(order.total)),
      "result-location": order.location,
      "result-payment": order.paymentMethod,
      "result-payment-status": order.paymentStatus,
      "result-status": order.orderStatus
    };
    Object.entries(fields).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value == null || value === "" ? "—" : String(value);
    });
    resultPanel.hidden = false;
  }

  function endpointReady() {
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(config.webAppUrl || "");
  }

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
        window[cb] = () => {};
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
        reject(new Error("The lookup timed out. Please try again."));
      }, timeoutMs || 25000);

      script.src = url.toString();
      document.head.appendChild(script);
    });
  }

  const presetOrderId = new URLSearchParams(location.search).get("orderId");
  if (presetOrderId) document.getElementById("track-order-id").value = presetOrderId;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    if (!endpointReady()) {
      setMessage("Order tracking is not configured yet. Please contact us.", true);
      return;
    }

    const orderId = form.elements.orderId.value.trim().toUpperCase();
    const phone = form.elements.phone.value.trim();

    button.disabled = true;
    button.textContent = "Looking up your order…";
    resultPanel.hidden = true;
    setMessage("Checking your order…");

    try {
      const result = await jsonp({ action: "track", orderId, phone }, 25000);
      if (!result || !result.ok || !result.order) {
        throw new Error((result && result.error) || "We could not find an order with those details.");
      }
      showOrder(result.order);
      setMessage("");
    } catch (error) {
      setMessage(error.message || "Could not reach the order service.", true);
    } finally {
      button.disabled = false;
      button.textContent = "Find my order";
    }
  });
});
