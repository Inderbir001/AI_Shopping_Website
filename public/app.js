const tokenKey = "novacart_token";

const nameInput = document.getElementById("nameInput");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const registerBtn = document.getElementById("registerBtn");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const authState = document.getElementById("authState");

const messageInput = document.getElementById("messageInput");
const askBtn = document.getElementById("askBtn");
const chatOutput = document.getElementById("chatOutput");

const searchInput = document.getElementById("searchInput");
const categoryInput = document.getElementById("categoryInput");
const minPriceInput = document.getElementById("minPriceInput");
const maxPriceInput = document.getElementById("maxPriceInput");
const sortInput = document.getElementById("sortInput");
const loadProductsBtn = document.getElementById("loadProductsBtn");

const catalogGrid = document.getElementById("catalogGrid");
const personalizedGrid = document.getElementById("personalizedGrid");
const personalizedBtn = document.getElementById("personalizedBtn");

const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const checkoutBtn = document.getElementById("checkoutBtn");
const ordersList = document.getElementById("ordersList");

let session = {
  token: localStorage.getItem(tokenKey) || "",
  user: null
};

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;

  const response = await fetch(path, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

function setToken(token) {
  session.token = token || "";
  if (session.token) localStorage.setItem(tokenKey, session.token);
  else localStorage.removeItem(tokenKey);
}

function setAuthUI() {
  const signedIn = Boolean(session.user && session.token);
  logoutBtn.disabled = !signedIn;
  personalizedBtn.disabled = !signedIn;
  checkoutBtn.disabled = !signedIn;
  authState.textContent = signedIn
    ? `Signed in as ${session.user.name} (${session.user.email})`
    : "Not signed in";
}

function productCard(product) {
  const disabled = product.stock <= 0 ? "disabled" : "";
  return `
    <article class="card">
      <h3>${escapeHTML(product.name)}</h3>
      <div class="meta">
        <span>${escapeHTML(product.category)}</span>
        <span>Stock: ${product.stock}</span>
      </div>
      <div class="price">$${product.price}</div>
      <p>${escapeHTML(product.description)}</p>
      <button class="add-btn" data-add="${product.id}" ${disabled}>Add to cart</button>
    </article>
  `;
}

function recommendationCard(product) {
  return `
    <article class="card">
      <h3>${escapeHTML(product.name)}</h3>
      <div class="price">$${product.price}</div>
      <div class="small">Confidence: ${Math.round((product.confidence || 0.5) * 100)}%</div>
      <p>${escapeHTML(product.description)}</p>
    </article>
  `;
}

function renderCatalog(items) {
  if (!items.length) {
    catalogGrid.innerHTML = '<p class="small">No products found for current filters.</p>';
    return;
  }
  catalogGrid.innerHTML = items.map(productCard).join("");
}

function renderPersonalized(items) {
  if (!items.length) {
    personalizedGrid.innerHTML = '<p class="small">No personalized picks yet. Interact with products first.</p>';
    return;
  }
  personalizedGrid.innerHTML = items.map(recommendationCard).join("");
}

function renderCart(cart) {
  if (!cart.items.length) {
    cartItems.innerHTML = '<p class="small">Cart is empty.</p>';
    cartTotal.textContent = "Total: $0";
    return;
  }

  cartItems.innerHTML = cart.items
    .map(
      (item) => `
      <div class="list-item">
        <div class="row">
          <strong>${escapeHTML(item.name)}</strong>
          <span>$${item.lineTotal}</span>
        </div>
        <div class="row">
          <span class="small">Qty: ${item.quantity}</span>
          <button class="ghost" data-remove="${item.productId}">Remove</button>
        </div>
      </div>
    `
    )
    .join("");

  cartTotal.textContent = `Total: $${cart.total}`;
}

function renderOrders(orders) {
  if (!orders.length) {
    ordersList.innerHTML = '<p class="small">No orders yet.</p>';
    return;
  }

  ordersList.innerHTML = orders
    .map(
      (order) => `
      <div class="list-item">
        <div class="row">
          <strong>Order #${order.id}</strong>
          <span>$${order.total}</span>
        </div>
        <div class="small">${new Date(order.createdAt).toLocaleString()} | ${order.status}</div>
      </div>
    `
    )
    .join("");
}

async function hydrateSession() {
  if (!session.token) {
    setAuthUI();
    return;
  }
  try {
    const data = await api("/api/me");
    session.user = data.user;
  } catch {
    session.user = null;
    setToken("");
  }
  setAuthUI();
}

async function register() {
  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const data = await api("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password })
  });
  setToken(data.token);
  session.user = data.user;
  setAuthUI();
  await Promise.all([loadCart(), loadOrders(), loadPersonalized()]);
}

async function login() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const data = await api("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  setToken(data.token);
  session.user = data.user;
  setAuthUI();
  await Promise.all([loadCart(), loadOrders(), loadPersonalized()]);
}

async function logout() {
  if (session.token) {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
  }
  session.user = null;
  setToken("");
  setAuthUI();
  renderCart({ items: [], total: 0 });
  renderOrders([]);
  renderPersonalized([]);
}

function productQueryParams() {
  const params = new URLSearchParams();
  if (searchInput.value.trim()) params.set("q", searchInput.value.trim());
  if (categoryInput.value.trim()) params.set("category", categoryInput.value.trim());
  if (minPriceInput.value.trim()) params.set("minPrice", minPriceInput.value.trim());
  if (maxPriceInput.value.trim()) params.set("maxPrice", maxPriceInput.value.trim());
  params.set("sort", sortInput.value || "featured");
  return params.toString();
}

async function loadProducts() {
  const query = productQueryParams();
  const data = await api(`/api/products?${query}`, { method: "GET" });
  renderCatalog(data.items || []);
}

async function askAI() {
  const message = messageInput.value.trim();
  if (!message) return;

  askBtn.disabled = true;
  chatOutput.textContent = "Analyzing your request...";
  try {
    const data = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message })
    });
    const sourceLabel = data.provider === "openai" ? "OpenAI" : "Local AI";
    chatOutput.textContent = `[${sourceLabel}]\n\n${data.reply}`;
    renderPersonalized(data.picks || []);
  } catch (error) {
    chatOutput.textContent = `Error: ${error.message}`;
  } finally {
    askBtn.disabled = false;
  }
}

async function addToCart(productId) {
  if (!session.token) {
    alert("Please login first to add items to cart.");
    return;
  }
  await api("/api/cart/items", {
    method: "POST",
    body: JSON.stringify({ productId, quantity: 1 })
  });
  await Promise.all([loadCart(), loadProducts()]);
}

async function removeFromCart(productId) {
  await api(`/api/cart/items/${productId}`, { method: "DELETE" });
  await Promise.all([loadCart(), loadProducts()]);
}

async function loadCart() {
  if (!session.token) {
    renderCart({ items: [], total: 0 });
    return;
  }
  const data = await api("/api/cart");
  renderCart(data);
}

async function checkout() {
  if (!session.token) return;
  const data = await api("/api/checkout", { method: "POST" });
  alert(`Order #${data.order.id} placed successfully.`);
  await Promise.all([loadCart(), loadOrders(), loadProducts(), loadPersonalized()]);
}

async function loadOrders() {
  if (!session.token) {
    renderOrders([]);
    return;
  }
  const data = await api("/api/orders");
  renderOrders(data.orders || []);
}

async function loadPersonalized() {
  if (!session.token) {
    renderPersonalized([]);
    return;
  }
  const data = await api("/api/personalized");
  renderPersonalized(data.picks || []);
}

registerBtn.addEventListener("click", () => register().catch((e) => alert(e.message)));
loginBtn.addEventListener("click", () => login().catch((e) => alert(e.message)));
logoutBtn.addEventListener("click", () => logout().catch((e) => alert(e.message)));
askBtn.addEventListener("click", () => askAI());
loadProductsBtn.addEventListener("click", () => loadProducts().catch((e) => alert(e.message)));
personalizedBtn.addEventListener("click", () => loadPersonalized().catch((e) => alert(e.message)));
checkoutBtn.addEventListener("click", () => checkout().catch((e) => alert(e.message)));

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") askAI();
});

[searchInput, categoryInput, minPriceInput, maxPriceInput, sortInput].forEach((el) => {
  el.addEventListener("change", () => loadProducts().catch(() => {}));
});

catalogGrid.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-add]");
  if (!btn) return;
  addToCart(Number(btn.dataset.add)).catch((e) => alert(e.message));
});

cartItems.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-remove]");
  if (!btn) return;
  removeFromCart(Number(btn.dataset.remove)).catch((e) => alert(e.message));
});

(async function init() {
  await hydrateSession();
  await Promise.all([loadProducts(), loadCart(), loadOrders(), loadPersonalized()]);
})();
