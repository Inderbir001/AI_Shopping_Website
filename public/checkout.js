const checkoutItems = document.getElementById("checkoutItems");
const checkoutTotal = document.getElementById("checkoutTotal");
const placeOrderBtn = document.getElementById("placeOrderBtn");

const fullName = document.getElementById("fullName");
const addressLine1 = document.getElementById("addressLine1");
const addressLine2 = document.getElementById("addressLine2");
const city = document.getElementById("city");
const state = document.getElementById("state");
const postalCode = document.getElementById("postalCode");
const country = document.getElementById("country");
const paymentMethod = document.getElementById("paymentMethod");

function renderCartItems(cart) {
  const items = cart.items || [];
  if (!items.length) {
    checkoutItems.innerHTML = '<p class="empty">Your cart is empty. Add products before checkout.</p>';
    checkoutTotal.textContent = Nova.money(0);
    placeOrderBtn.disabled = true;
    return;
  }

  placeOrderBtn.disabled = false;
  checkoutItems.innerHTML = items
    .map(
      (item) => `
      <article class="line-item">
        <div>
          <h3><a class="text-link" href="/product.html?id=${item.productId}">${Nova.escapeHTML(item.name)}</a></h3>
          <p class="muted">Qty ${item.quantity} x ${Nova.money(item.price)}</p>
        </div>
        <strong>${Nova.money(item.lineTotal)}</strong>
      </article>
    `
    )
    .join("");

  checkoutTotal.textContent = Nova.money(cart.total || 0);
}

function shippingPayload() {
  return {
    fullName: fullName.value.trim(),
    addressLine1: addressLine1.value.trim(),
    addressLine2: addressLine2.value.trim(),
    city: city.value.trim(),
    state: state.value.trim(),
    postalCode: postalCode.value.trim(),
    country: country.value.trim()
  };
}

function validateShipping(s) {
  if (!s.fullName || !s.addressLine1 || !s.city || !s.state || !s.postalCode || !s.country) {
    return "Please fill all required shipping fields.";
  }
  return "";
}

async function loadCheckoutCart() {
  try {
    const cart = await Nova.api("/api/cart");
    renderCartItems(cart);
  } catch (error) {
    if (error.status === 401) {
      window.location.href = "/account.html";
      return;
    }
    throw error;
  }
}

placeOrderBtn.addEventListener("click", async () => {
  const shippingAddress = shippingPayload();
  const err = validateShipping(shippingAddress);
  if (err) {
    alert(err);
    return;
  }

  placeOrderBtn.disabled = true;
  placeOrderBtn.textContent = "Processing...";

  try {
    const data = await Nova.api("/api/checkout", {
      method: "POST",
      body: JSON.stringify({
        paymentMethod: paymentMethod.value,
        shippingAddress
      })
    });

    await Nova.updateCartBadge();
    alert(`Order #${data.order.id} placed successfully.`);
    window.location.href = "/account.html#orders";
  } catch (error) {
    alert(error.message);
    placeOrderBtn.disabled = false;
    placeOrderBtn.textContent = "Place Order";
  }
});

(async function init() {
  await Nova.bindGlobalHeader();
  await loadCheckoutCart();
})();
