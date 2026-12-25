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
              srcset="${escapeAttr(p.mobileImage)} 448w, ${escapeAttr(p.image)} 896w"
              sizes="(max-width: 619px) 44vw, (max-width: 759px) 28vw, 300px"
              alt="${escapeAttr(p.color + " " + p.name)}"
              width="${Number(p.width) || 896}"
              height="${Number(p.height) || 1200}"
              loading="lazy"
              decoding="async"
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

          ${p.inStock === false
            ? `<button class="button" type="button" disabled style="opacity:.5;cursor:not-allowed">Out of stock</button>`
            : `<a class="button" href="order.html?item=${encodeURIComponent(p.id)}">Order this <span>↗</span></a>`}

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

  // Show the next product
  async function showNextProduct() {
    if (changing) return;

    changing = true;

    const nextIndex = (currentIndex + 1) % products.length;
    const product = products[nextIndex];

    const currentImage = showingA ? imageA : imageB;
    const nextImage = showingA ? imageB : imageA;

    try {
      // Prepare the next image
      nextImage.srcset = `${product.mobileImage || product.image} 448w, ${product.image} 896w`;
      nextImage.sizes = "(max-width: 759px) 300px, 460px";
      nextImage.src = product.image;
      nextImage.width = product.width || 896;
      nextImage.height = product.height || 1200;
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
    window.matchMedia("(min-width: 760px)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    products.length > 1
  ) {
    window.setInterval(showNextProduct, 2000);
  }

})();
