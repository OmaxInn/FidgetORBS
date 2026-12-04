(function () {
  const products = window.PRODUCTS || [];
  const grid = document.getElementById("product-grid");
  const money = n => new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB", maximumFractionDigits: 0 }).format(n);

  document.getElementById("year").textContent = new Date().getFullYear();

  grid.innerHTML = products.map(p => {
    const price = Number(p.price) > 0 ? money(Number(p.price)) : "Price coming soon";
    return `<article class="product-card">
      <div class="product-image">
        <img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.color + " " + p.name)}" loading="lazy"
          onerror="this.style.display='none';this.nextElementSibling.hidden=false">
        <span class="product-placeholder" hidden>ADD PRODUCT PHOTO</span>
      </div>
      <div class="product-info"><div><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.color)}</p></div><span class="product-price">${price}</span></div>
      <a class="button" href="order.html?item=${encodeURIComponent(p.id)}">Order this <span>↗</span></a>
    </article>`;
  }).join("");
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function escapeAttr(s) { return escapeHtml(s); }
})();