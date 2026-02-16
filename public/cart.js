const cartList = document.getElementById("cartList");
const cartTotal = document.getElementById("cartTotal");
const checkoutBtn = document.getElementById("checkoutBtn");

async function loadCart() {
  let data;
  try {
    data = await Nova.api("/api/cart");
  } catch (error) {
    if (error.status === 401) {
      cartList.innerHTML = '<p class="empty">Please sign in to view cart.</p>';
      cartTotal.textContent = "Subtotal: $0.00";
      checkoutBtn.disabled = true;
      return;
    }
    throw error;
  }

  const items = data.items || [];
  if (!items.length) {
    cartList.innerHTML = '<p class="empty">Your cart is empty.</p>';
    cartTotal.textContent = "Subtotal: $0.00";
    checkoutBtn.disabled = true;
    return;
  }

  checkoutBtn.disabled = false;
  cartList.innerHTML = items
    .map(
      (item) => `
      <article class="line-item">
        <div>
          <h3><a class="text-link" href="/product.html?id=${item.productId}">${Nova.escapeHTML(item.name)}</a></h3>
          <p class="muted">Qty ${item.quantity} | Unit ${Nova.money(item.price)}</p>
        </div>
        <div class="line-actions">
          <strong>${Nova.money(item.lineTotal)}</strong>
          <button data-remove="${item.productId}">Remove</button>
        </div>
      </article>
    `
    )
    .join("");

  cartTotal.textContent = `Subtotal: ${Nova.money(data.total)}`;
}

cartList.addEventListener("click", async (event) => {
  const btn = event.target.closest("button[data-remove]");
  if (!btn) return;
  try {
    await Nova.api(`/api/cart/items/${Number(btn.dataset.remove)}`, { method: "DELETE" });
    await Promise.all([loadCart(), Nova.updateCartBadge()]);
  } catch (error) {
    alert(error.message);
  }
});

checkoutBtn.addEventListener("click", async () => {
  try {
    const data = await Nova.api("/api/checkout", { method: "POST" });
    alert(`Order #${data.order.id} placed successfully.`);
    await Promise.all([loadCart(), Nova.updateCartBadge()]);
  } catch (error) {
    alert(error.message);
  }
});

(async function init() {
  await Nova.bindGlobalHeader();
  await loadCart();
})();
