const nameInput = document.getElementById("nameInput");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const registerBtn = document.getElementById("registerBtn");
const loginBtn = document.getElementById("loginBtn");
const authStatus = document.getElementById("authStatus");
const personalGrid = document.getElementById("personalGrid");
const ordersList = document.getElementById("ordersList");

function productCard(p) {
  return `
    <article class="product-card" data-product="${p.id}">
      <img class="product-image" src="${Nova.escapeHTML(p.imageUrl || "https://placehold.co/420x320/e3e6e6/111?text=Product")}" alt="${Nova.escapeHTML(p.name)}" />
      <h3>${Nova.escapeHTML(p.name)}</h3>
      <p class="muted">${Nova.escapeHTML(p.category)}</p>
      <p class="price">${Nova.money(p.price)}</p>
      <p class="desc">${Nova.escapeHTML(p.description)}</p>
      <a class="text-link" href="/product.html?id=${p.id}">View details</a>
    </article>
  `;
}

async function loadPersonalized() {
  try {
    const data = await Nova.api("/api/personalized");
    const items = data.picks || [];
    if (!items.length) {
      personalGrid.innerHTML = '<p class="empty">No recommendations yet. Browse products to train your profile.</p>';
      return;
    }
    personalGrid.innerHTML = items.map(productCard).join("");
  } catch (error) {
    if (error.status === 401) {
      personalGrid.innerHTML = '<p class="empty">Sign in to get personalized recommendations.</p>';
      return;
    }
    throw error;
  }
}

async function loadOrders() {
  try {
    const data = await Nova.api("/api/orders");
    const orders = data.orders || [];
    if (!orders.length) {
      ordersList.innerHTML = '<p class="empty">No orders yet.</p>';
      return;
    }

    ordersList.innerHTML = orders
      .map(
        (order) => `
        <article class="line-item">
          <div>
            <h3>Order #${order.id}</h3>
            <p class="muted">${new Date(order.createdAt).toLocaleString()}</p>
          </div>
          <div class="line-actions">
            <strong>${Nova.money(order.total)}</strong>
            <span class="tag">${order.status}</span>
          </div>
        </article>
      `
      )
      .join("");
  } catch (error) {
    if (error.status === 401) {
      ordersList.innerHTML = '<p class="empty">Sign in to view order history.</p>';
      return;
    }
    throw error;
  }
}

async function register() {
  const payload = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    password: passwordInput.value
  };

  const data = await Nova.api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  Nova.setToken(data.token);
  await initialize();
}

async function login() {
  const payload = {
    email: emailInput.value.trim(),
    password: passwordInput.value
  };

  const data = await Nova.api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  Nova.setToken(data.token);
  await initialize();
}

registerBtn.addEventListener("click", () => register().catch((e) => alert(e.message)));
loginBtn.addEventListener("click", () => login().catch((e) => alert(e.message)));
personalGrid.addEventListener("click", (event) => {
  const anchor = event.target.closest("a");
  if (anchor) return;
  const card = event.target.closest("article[data-product]");
  if (!card) return;
  window.location.href = `/product.html?id=${card.dataset.product}`;
});

async function initialize() {
  const user = await Nova.bindGlobalHeader();
  authStatus.textContent = user
    ? `Signed in as ${user.name} (${user.email})`
    : "Not signed in.";

  await Promise.all([loadPersonalized(), loadOrders(), Nova.updateCartBadge()]);
}

initialize();
