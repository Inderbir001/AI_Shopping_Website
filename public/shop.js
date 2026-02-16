const qInput = document.getElementById("qInput");
const categoryInput = document.getElementById("categoryInput");
const minInput = document.getElementById("minInput");
const maxInput = document.getElementById("maxInput");
const sortInput = document.getElementById("sortInput");
const applyBtn = document.getElementById("applyBtn");
const productGrid = document.getElementById("productGrid");

const aiInput = document.getElementById("aiInput");
const aiBtn = document.getElementById("aiBtn");
const aiOutput = document.getElementById("aiOutput");

function fillFromUrl() {
  const params = new URLSearchParams(window.location.search);
  qInput.value = params.get("q") || "";
  categoryInput.value = params.get("category") || "";
}

function buildQuery() {
  const params = new URLSearchParams();
  if (qInput.value.trim()) params.set("q", qInput.value.trim());
  if (categoryInput.value.trim()) params.set("category", categoryInput.value.trim());
  if (minInput.value.trim()) params.set("minPrice", minInput.value.trim());
  if (maxInput.value.trim()) params.set("maxPrice", maxInput.value.trim());
  params.set("sort", sortInput.value || "featured");
  return params.toString();
}

async function loadProducts() {
  const query = buildQuery();
  const data = await Nova.api(`/api/products?${query}`);
  const items = data.items || [];

  if (!items.length) {
    productGrid.innerHTML = '<p class="empty">No products found.</p>';
    return;
  }

  productGrid.innerHTML = items
    .map(
      (p) => `
      <article class="product-card" data-product="${p.id}">
        <img class="product-image" src="${Nova.escapeHTML(p.imageUrl || "https://placehold.co/420x320/e3e6e6/111?text=Product")}" alt="${Nova.escapeHTML(p.name)}" />
        <h3>${Nova.escapeHTML(p.name)}</h3>
        <p class="muted">${Nova.escapeHTML(p.category)} | Stock ${p.stock}</p>
        <p class="price">${Nova.money(p.price)}</p>
        <p class="desc">${Nova.escapeHTML(p.description)}</p>
        <button data-add="${p.id}" ${p.stock <= 0 ? "disabled" : ""}>Add to cart</button>
      </article>
    `
    )
    .join("");
}

async function askAI() {
  const text = aiInput.value.trim();
  if (!text) return;
  aiOutput.textContent = "Thinking...";
  try {
    const data = await Nova.api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: text })
    });
    const picks = (data.picks || [])
      .map((p) => `- ${p.name} (${Nova.money(p.price)})`)
      .join("\n");
    aiOutput.textContent = `${data.reply}\n\nSuggested products:\n${picks}`;
  } catch (error) {
    aiOutput.textContent = error.message;
  }
}

applyBtn.addEventListener("click", () => {
  const query = buildQuery();
  history.replaceState({}, "", `/shop.html?${query}`);
  loadProducts().catch((e) => alert(e.message));
});

productGrid.addEventListener("click", async (event) => {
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

aiBtn.addEventListener("click", askAI);

(async function init() {
  await Nova.bindGlobalHeader();
  fillFromUrl();
  await loadProducts();
})();
