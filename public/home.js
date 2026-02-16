async function loadFeatured() {
  const data = await Nova.api("/api/products?sort=featured");
  const items = (data.items || []).slice(0, 8);
  const grid = document.getElementById("featuredGrid");
  grid.innerHTML = items
    .map(
      (p) => `
      <article class="product-card" data-product="${p.id}">
        <img class="product-image" src="${Nova.escapeHTML(p.imageUrl || "https://placehold.co/420x320/e3e6e6/111?text=Product")}" alt="${Nova.escapeHTML(p.name)}" />
        <h3>${Nova.escapeHTML(p.name)}</h3>
        <p class="muted">${Nova.escapeHTML(p.category)}</p>
        <p class="price">${Nova.money(p.price)}</p>
        <p class="desc">${Nova.escapeHTML(p.description)}</p>
        <button data-add="${p.id}">Add to cart</button>
      </article>
    `
    )
    .join("");
}

async function askHomeAI() {
  const input = document.getElementById("homePrompt");
  const out = document.getElementById("homeOutput");
  const text = input.value.trim();
  if (!text) return;

  out.textContent = "Thinking...";
  try {
    const data = await Nova.api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: text })
    });
    out.textContent = data.reply || "No response";
  } catch (error) {
    out.textContent = error.message;
  }
}

document.getElementById("featuredGrid").addEventListener("click", async (event) => {
  const btn = event.target.closest("button[data-add]");
  if (btn) {
    try {
      await Nova.api("/api/cart/items", {
        method: "POST",
        body: JSON.stringify({ productId: Number(btn.dataset.add), quantity: 1 })
      });
      await Nova.updateCartBadge();
      btn.textContent = "Added";
    } catch (error) {
      alert(error.message);
    }
    return;
  }

  const card = event.target.closest("article[data-product]");
  if (!card) return;
  window.location.href = `/product.html?id=${card.dataset.product}`;
});

document.getElementById("homeAskBtn").addEventListener("click", askHomeAI);

(async function init() {
  await Nova.bindGlobalHeader();
  await loadFeatured();
})();
