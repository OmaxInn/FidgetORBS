document.addEventListener("DOMContentLoaded", () => {
  "use strict";
  const config = window.FIDGET_ORDER_CONFIG || {};
  const form = document.getElementById("track-form");
  const button = document.getElementById("track-submit");
  const message = document.getElementById("track-message");
  const resultPanel = document.getElementById("track-result");
  document.querySelectorAll(".year").forEach(el => el.textContent = new Date().getFullYear());

  function setMessage(text, error = false) {
    message.className = error ? "form-status error" : "form-status";
    message.textContent = text;
  }

  function showOrder(order) {
    const fields = {
      "result-id": order.orderId,
      "result-product": order.product,
      "result-quantity": order.quantity,
      "result-total": new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", maximumFractionDigits: 0 }).format(Number(order.total)),
      "result-location": order.location,
      "result-payment": order.paymentMethod,
      "result-payment-status": order.paymentStatus,
      "result-status": order.orderStatus
    };
    Object.entries(fields).forEach(([id, value]) => { document.getElementById(id).textContent = value == null ? "—" : String(value); });
    resultPanel.hidden = false;
  }

  const presetOrderId = new URLSearchParams(location.search).get("orderId");
  if (presetOrderId) document.getElementById("track-order-id").value = presetOrderId;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(config.webAppUrl || "")) {
      setMessage("Order tracking is not configured yet. Please contact us.", true);
      return;
    }
    const orderId = form.elements.orderId.value.trim().toUpperCase();
    const phone = form.elements.phone.value.trim();
    const url = new URL(config.webAppUrl);
    url.searchParams.set("action", "track");
    url.searchParams.set("orderId", orderId);
    url.searchParams.set("phone", phone);
    button.disabled = true;
    button.textContent = "Looking up your order…";
    resultPanel.hidden = true;
    setMessage("Checking your order…");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(url.toString(), { method: "GET", credentials: "omit", cache: "no-store", signal: controller.signal, redirect: "follow", referrerPolicy: "no-referrer" });
      let result;
      try { result = await response.json(); }
      catch (_) { throw new Error("The order service returned an unreadable response."); }
      if (!response.ok || !result.ok || !result.order) throw new Error(result.error || "We could not find an order with those details.");
      showOrder(result.order);
      setMessage("");
    } catch (error) {
      setMessage(error.name === "AbortError" ? "The lookup timed out. Please try again." : (error.message || "Could not reach the order service. Please try again."), true);
    } finally {
      clearTimeout(timer);
      button.disabled = false;
      button.textContent = "Find my order";
    }
  });
});
