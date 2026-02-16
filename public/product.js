const productDetail = document.getElementById("productDetail");
const relatedGrid = document.getElementById("relatedGrid");

function getProductId() {
  const params = new URLSearchParams(window.location.search);
  return Number(params.get("id") || 0);
}

function productImage(p) {
  return Nova.escapeHTML(p.imageUrl || "https://placehold.co/640x480/e3e6e6/111?text=Product");
}

function relatedCard(p) {
  return `
    <article class="product-card" data-product="${p.id}">
      <img class="product-image" src="${productImage(p)}" alt="${Nova.escapeHTML(p.name)}" />
      <h3>${Nova.escapeHTML(p.name)}</h3>
      <p class="muted">${Nova.escapeHTML(p.category)}</p>
      <p class="price">${Nova.money(p.price)}</p>
      <button data-add="${p.id}">Add to cart</button>
    </article>
  `;
}

function detailTemplate(p) {
  const vibes = (p.vibe || []).map((v) => `<span class="chip">${Nova.escapeHTML(v)}</span>`).join("");
  return `
    <div class="detail-media">
      <img class="detail-image" src="${productImage(p)}" alt="${Nova.escapeHTML(p.name)}" />
    </div>
    <div class="detail-info">
      <p class="muted">${Nova.escapeHTML(p.category)}</p>
      <h1>${Nova.escapeHTML(p.name)}</h1>
      <p class="detail-price">${Nova.money(p.price)}</p>
      <p class="desc">${Nova.escapeHTML(p.description)}</p>
      <p class="muted">Stock: ${p.stock}</p>
      <div class="chips">${vibes || '<span class="chip">general</span>'}</div>
      <div class="detail-actions">
        <button id="addToCartBtn" ${p.stock <= 0 ? "disabled" : ""}>Add to Cart</button>
        <button id="buyNowBtn" ${p.stock <= 0 ? "disabled" : ""}>Buy Now</button>
      </div>
    </div>
  `;
}

async function addToCart(productId, qty = 1) {
  try {
    await Nova.api("/api/cart/items", {
      method: "POST",
      body: JSON.stringify({ productId, quantity: qty })
    });
  } catch (error) {
    if (error.status === 401) {
      window.location.href = "/account.html";
      return;
    }
    throw error;
  }
  await Nova.updateCartBadge();
}

async function loadProduct(productId) {
  if (!productId) {
    productDetail.innerHTML = '<p class="empty">Invalid product link.</p>';
    return null;
  }

  try {
    const data = await Nova.api(`/api/products/${productId}`);
    const p = data.product;
    productDetail.innerHTML = detailTemplate(p);

    document.getElementById("addToCartBtn")?.addEventListener("click", async () => {
      try {
        await addToCart(p.id, 1);
        alert("Added to cart");
      } catch (error) {
        alert(error.message);
      }
    });

    document.getElementById("buyNowBtn")?.addEventListener("click", async () => {
      try {
        await addToCart(p.id, 1);
        await Nova.api("/api/checkout", { method: "POST" });
        await Nova.updateCartBadge();
        alert("Order placed successfully.");
        window.location.href = "/account.html#orders";
      } catch (error) {
        alert(error.message);
      }
    });

    return p;
  } catch (error) {
    productDetail.innerHTML = `<p class="empty">${Nova.escapeHTML(error.message)}</p>`;
    return null;
  }
}

async function loadRelated(currentProduct) {
  const data = await Nova.api(`/api/products?category=${encodeURIComponent(currentProduct.category)}&sort=featured`);
  const items = (data.items || []).filter((p) => p.id !== currentProduct.id).slice(0, 6);
  if (!items.length) {
    relatedGrid.innerHTML = '<p class="empty">No related products found.</p>';
    return;
  }
  relatedGrid.innerHTML = items.map(relatedCard).join("");
}

relatedGrid.addEventListener("click", async (event) => {
  const addBtn = event.target.closest("button[data-add]");
  if (addBtn) {
    try {
      await addToCart(Number(addBtn.dataset.add), 1);
      addBtn.textContent = "Added";
    } catch (error) {
      alert(error.message);
    }
    return;
  }

  const card = event.target.closest("article[data-product]");
  if (!card) return;
  window.location.href = `/product.html?id=${card.dataset.product}`;
});

(async function init() {
  await Nova.bindGlobalHeader();
  const product = await loadProduct(getProductId());
  if (product) await loadRelated(product);
})();
