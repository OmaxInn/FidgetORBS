
document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const config = window.FIDGET_ORDER_CONFIG || {};

  const form = document.getElementById("track-form");
  const button = document.getElementById("track-submit");
  const message = document.getElementById("track-message");
  const resultPanel = document.getElementById("track-result");

  document.querySelectorAll(".year").forEach(el => {
    el.textContent = new Date().getFullYear();
  });

  function setMessage(text, error = false) {
    message.className = error
      ? "form-status error"
      : "form-status";

    message.textContent = text;
  }

  function showOrder(order) {

    const fields = {
      "result-id": order.orderId,
      "result-product": order.product,
      "result-quantity": order.quantity,

      "result-total": new Intl.NumberFormat("en-ET", {
        style: "currency",
        currency: "ETB",
        maximumFractionDigits: 0
      }).format(Number(order.total)),

      "result-location": order.location,
      "result-payment": order.paymentMethod,
      "result-payment-status": order.paymentStatus,
      "result-status": order.orderStatus
    };

    Object.entries(fields).forEach(([id, value]) => {

      const element = document.getElementById(id);

      if (element) {
        element.textContent =
          value == null || value === ""
            ? "—"
            : String(value);
      }

    });

    resultPanel.hidden = false;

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

  // Hidden iframe receives Apps Script response.
  const iframe = document.createElement("iframe");

  iframe.name = "fidget-track-frame";
  iframe.title = "Order tracking";
  iframe.style.display = "none";

  document.body.appendChild(iframe);

  function lookupOrder(orderId, phone) {

    return new Promise((resolve, reject) => {

      const requestId = makeKey();

      const url = new URL(config.webAppUrl);

      url.searchParams.set("action", "track");
      url.searchParams.set("orderId", orderId);
      url.searchParams.set("phone", phone);
      url.searchParams.set("requestId", requestId);

      let finished = false;

      const cleanup = () => {
        window.removeEventListener("message", onMessage);
        clearTimeout(timer);
      };

      const finish = (callback, value) => {
        if (finished) return;

        finished = true;
        cleanup();
        callback(value);
      };

      function onMessage(event) {

        if (event.source !== iframe.contentWindow) return;

        const response = event.data;

        if (!response || response.type !== "fidget-orbs-status") {
          return;
        }

        const data = response.data;

        if (!data || data.requestId !== requestId) {
          return;
        }

        if (!data.ok || !data.order) {
          finish(
            reject,
            new Error(data.error || "We could not find your order.")
          );
          return;
        }

        finish(resolve, data.order);

      }

      window.addEventListener("message", onMessage);

      const timer = setTimeout(() => {

        finish(
          reject,
          new Error("Tracking timed out. Please try again.")
        );

      }, 25000);

      try {
        iframe.src = url.toString();
      } catch (error) {
        finish(reject, error);
      }

    });

  }

  const presetOrderId =
    new URLSearchParams(location.search).get("orderId");

  if (presetOrderId) {
    document.getElementById("track-order-id").value =
      presetOrderId;
  }

  form.addEventListener("submit", async event => {

    event.preventDefault();

    if (!form.reportValidity()) return;

    if (!endpointReady()) {
      setMessage(
        "Order tracking is not configured yet. Please contact us.",
        true
      );
      return;
    }

    const orderId =
      form.elements.orderId.value.trim().toUpperCase();

    const phone =
      form.elements.phone.value.trim();

    button.disabled = true;
    button.textContent = "Looking up your order…";

    resultPanel.hidden = true;

    setMessage("Checking your order…");

    try {

      const order = await lookupOrder(orderId, phone);

      showOrder(order);

      setMessage("");

    } catch (error) {

      setMessage(
        error.message || "Could not reach the order service.",
        true
      );

    } finally {

      button.disabled = false;
      button.textContent = "Find my order";

    }

  });

});
