
(function () {
  const products = window.PRODUCTS || [];

  const grid = document.getElementById("product-grid");
  const year = document.getElementById("year");

  const money = n =>
    new Intl.NumberFormat("en-ET", {
      style: "currency",
      currency: "ETB",
      maximumFractionDigits: 0
    }).format(n);

  // Footer year
  if (year) {
    year.textContent = new Date().getFullYear();
  }

  // Escape HTML safely
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  }

  function escapeAttr(s) {
    return escapeHtml(s);
  }

  // =====================================
  // PRODUCT COLLECTION
  // =====================================

  if (grid) {
    grid.innerHTML = products.map(p => {
      const price = Number(p.price) > 0
        ? money(Number(p.price))
        : "Price coming soon";

      return `
        <article class="product-card">

          <div class="product-image">
            <img
              src="${escapeAttr(p.image)}"
              alt="${escapeAttr(p.color + " " + p.name)}"
              loading="lazy"
              onerror="this.style.display='none';this.nextElementSibling.hidden=false"
            >

            <span class="product-placeholder" hidden>
              ADD PRODUCT PHOTO
            </span>
          </div>

          <div class="product-info">
            <div>
              <h3>${escapeHtml(p.name)}</h3>
              <p>${escapeHtml(p.color)}</p>
            </div>

            <span class="product-price">${price}</span>
          </div>

          <a class="button" href="order.html?item=${encodeURIComponent(p.id)}">
            Order this <span>↗</span>
          </a>

        </article>
      `;
    }).join("");
  }

  // =====================================
  // ROTATING HERO PRODUCT SHOWCASE
  // =====================================

  const imageA = document.getElementById("hero-image-a");
  const imageB = document.getElementById("hero-image-b");
  const indexLabel = document.getElementById("hero-product-index");

  if (!imageA || !imageB || products.length === 0) return;

  let currentIndex = 0;
  let showingA = true;
  let changing = false;

  // Preload all product images
  const preloadedImages = products.map(product => {
    const img = new Image();
    img.src = product.image;
    return img;
  });

  // Show the next product
  async function showNextProduct() {
    if (changing) return;

    changing = true;

    const nextIndex = (currentIndex + 1) % products.length;
    const product = products[nextIndex];

    const currentImage = showingA ? imageA : imageB;
    const nextImage = showingA ? imageB : imageA;

    try {
      // Wait until the next product image is loaded
      const preload = preloadedImages[nextIndex];

      if (!preload.complete) {
        await new Promise((resolve, reject) => {
          preload.onload = resolve;
          preload.onerror = reject;
        });
      }

      // Prepare the next image
      nextImage.src = product.image;
      nextImage.alt = product.name;
      nextImage.removeAttribute("aria-hidden");

      if (typeof nextImage.decode === "function") {
        await nextImage.decode();
      }

      // Smooth crossfade
      nextImage.classList.add("active");
      currentImage.classList.remove("active");

      // Update current product
      currentIndex = nextIndex;
      showingA = !showingA;

      // Update product number
      if (indexLabel) {
        indexLabel.textContent =
          "FIDGET ORBS / " +
          String(currentIndex + 1).padStart(3, "0");
      }

    } catch (error) {
      console.warn(
        "Could not load hero product:",
        product.image
      );
    } finally {
      changing = false;
    }
  }

  // Change product every 2 seconds
  if (
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    products.length > 1
  ) {
    window.setInterval(showNextProduct, 2000);
  }

})();
