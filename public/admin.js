const ADMIN_TOKEN_KEY = "novacart_admin_token";
const ORDER_STATUSES = ["pending", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"];

const adminAuthPanel = document.getElementById("adminAuthPanel");
const adminConsole = document.getElementById("adminConsole");
const productPanel = document.getElementById("productPanel");
const userPanel = document.getElementById("userPanel");
const orderPanel = document.getElementById("orderPanel");

const adminEmailInput = document.getElementById("adminEmailInput");
const adminPasswordInput = document.getElementById("adminPasswordInput");
const adminLoginBtn = document.getElementById("adminLoginBtn");
const adminLogoutBtn = document.getElementById("adminLogoutBtn");
const adminMe = document.getElementById("adminMe");

const dashboardStats = document.getElementById("dashboardStats");
const adminProductsTable = document.getElementById("adminProductsTable");
const adminUsersTable = document.getElementById("adminUsersTable");
const adminOrdersTable = document.getElementById("adminOrdersTable");

const pName = document.getElementById("pName");
const pCategory = document.getElementById("pCategory");
const pPrice = document.getElementById("pPrice");
const pStock = document.getElementById("pStock");
const pSku = document.getElementById("pSku");
const pImage = document.getElementById("pImage");
const pImageFile = document.getElementById("pImageFile");
const pVibe = document.getElementById("pVibe");
const pDesc = document.getElementById("pDesc");
const createProductBtn = document.getElementById("createProductBtn");

const adminProductSearch = document.getElementById("adminProductSearch");
const adminProductStatus = document.getElementById("adminProductStatus");
const refreshProductsBtn = document.getElementById("refreshProductsBtn");

const orderStatusFilter = document.getElementById("orderStatusFilter");
const refreshOrdersBtn = document.getElementById("refreshOrdersBtn");

const editModal = document.getElementById("editModal");
const closeEditModalBtn = document.getElementById("closeEditModalBtn");
const saveEditBtn = document.getElementById("saveEditBtn");

const eName = document.getElementById("eName");
const eCategory = document.getElementById("eCategory");
const ePrice = document.getElementById("ePrice");
const eStock = document.getElementById("eStock");
const eSku = document.getElementById("eSku");
const eImageUrl = document.getElementById("eImageUrl");
const eVibe = document.getElementById("eVibe");
const eImageFile = document.getElementById("eImageFile");
const eDesc = document.getElementById("eDesc");

let editingProductId = null;

function getAdminToken() {
  return localStorage.getItem(ADMIN_TOKEN_KEY) || "";
}

function setAdminToken(token) {
  if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function adminApi(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || "Request failed");
    err.status = response.status;
    throw err;
  }
  return data;
}

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(v) {
  return `$${Number(v || 0).toFixed(2)}`;
}

function fmtDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString();
}

function setAdminView(loggedIn) {
  adminAuthPanel.hidden = loggedIn;
  adminConsole.hidden = !loggedIn;
  productPanel.hidden = !loggedIn;
  userPanel.hidden = !loggedIn;
  orderPanel.hidden = !loggedIn;
  adminLogoutBtn.hidden = !loggedIn;
}

function toDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

async function maybeUploadProductImage(productId, fileInput) {
  const file = fileInput?.files?.[0];
  if (!file) return null;
  const dataUrl = await toDataURL(file);
  const payload = await adminApi(`/api/admin/products/${productId}/image`, {
    method: "POST",
    body: JSON.stringify({ dataUrl })
  });
  fileInput.value = "";
  return payload.imageUrl;
}

function renderDashboard(payload) {
  const summary = payload.summary || {};
  const items = [
    ["Products", summary.totalProducts],
    ["Active", summary.activeProducts],
    ["Inactive", summary.inactiveProducts],
    ["Low Stock", summary.lowStockProducts],
    ["Users", summary.totalUsers],
    ["Orders", summary.totalOrders],
    ["Revenue", money(summary.revenue || 0)],
    ["Orders 24h", summary.ordersLast24h]
  ];

  dashboardStats.innerHTML = items
    .map(
      ([k, v]) => `
      <article class="stat-card">
        <p>${esc(k)}</p>
        <strong>${esc(v)}</strong>
      </article>
    `
    )
    .join("");
}

function getProductQuery() {
  const params = new URLSearchParams();
  if (adminProductSearch.value.trim()) params.set("q", adminProductSearch.value.trim());
  if (adminProductStatus.value) params.set("status", adminProductStatus.value);
  return params.toString();
}

function productRow(p) {
  return `
    <tr>
      <td>${p.id}</td>
      <td>
        <div class="product-cell">
          <img src="${esc(p.imageUrl || "https://placehold.co/64x64/e3e6e6/111?text=No+Img")}" alt="${esc(p.name)}" />
          <span>${esc(p.name)}</span>
        </div>
      </td>
      <td>${esc(p.category)}</td>
      <td>${money(p.price)}</td>
      <td>
        <input data-stock-input="${p.id}" type="number" min="0" value="${p.stock}" class="mini-input" />
      </td>
      <td>${p.isActive ? "Active" : "Inactive"}</td>
      <td>${esc(p.sku || "-")}</td>
      <td>${fmtDate(p.updatedAt)}</td>
      <td class="actions">
        <button data-edit="${p.id}">Edit</button>
        <button data-stock-save="${p.id}">Save Stock</button>
        <button data-toggle-active="${p.id}" data-active="${p.isActive}">${p.isActive ? "Archive" : "Restore"}</button>
        <button data-delete="${p.id}">Delete</button>
      </td>
    </tr>
  `;
}

function renderProducts(items) {
  if (!items.length) {
    adminProductsTable.innerHTML = '<p class="empty">No products found.</p>';
    return;
  }

  adminProductsTable.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Category</th>
          <th>Price</th>
          <th>Stock</th>
          <th>Status</th>
          <th>SKU</th>
          <th>Updated</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>${items.map(productRow).join("")}</tbody>
    </table>
  `;
}

function renderUsers(users) {
  if (!users.length) {
    adminUsersTable.innerHTML = '<p class="empty">No users found.</p>';
    return;
  }

  adminUsersTable.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Name</th>
          <th>Email</th>
          <th>Created</th>
          <th>Cart Items</th>
          <th>Orders</th>
          <th>Total Spent</th>
        </tr>
      </thead>
      <tbody>
        ${users
          .map(
            (u) => `
          <tr>
            <td>${u.id}</td>
            <td>${esc(u.name)}</td>
            <td>${esc(u.email)}</td>
            <td>${fmtDate(u.createdAt)}</td>
            <td>${u.cartItems}</td>
            <td>${u.ordersCount}</td>
            <td>${money(u.totalSpent)}</td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function orderStatusSelect(order) {
  return `
    <select data-order-status="${order.id}" class="mini-input">
      ${ORDER_STATUSES.map((s) => `<option value="${s}" ${s === order.status ? "selected" : ""}>${s}</option>`).join("")}
    </select>
  `;
}

function renderOrders(orders) {
  if (!orders.length) {
    adminOrdersTable.innerHTML = '<p class="empty">No orders found.</p>';
    return;
  }

  adminOrdersTable.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>User</th>
          <th>Total</th>
          <th>Status</th>
          <th>Created</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        ${orders
          .map(
            (o) => `
          <tr>
            <td>${o.id}</td>
            <td>${o.userId}</td>
            <td>${money(o.total)}</td>
            <td>${orderStatusSelect(o)}</td>
            <td>${fmtDate(o.createdAt)}</td>
            <td><button data-save-order="${o.id}">Save</button></td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

async function loadDashboard() {
  const data = await adminApi("/api/admin/dashboard");
  renderDashboard(data);
}

async function loadProducts() {
  const query = getProductQuery();
  const data = await adminApi(`/api/admin/products?${query}`);
  renderProducts(data.items || []);
}

async function loadUsers() {
  const data = await adminApi("/api/admin/users");
  renderUsers(data.users || []);
}

async function loadOrders() {
  const params = new URLSearchParams();
  if (orderStatusFilter.value) params.set("status", orderStatusFilter.value);
  const data = await adminApi(`/api/admin/orders?${params.toString()}`);
  renderOrders(data.orders || []);
}

async function createProduct() {
  const payload = {
    name: pName.value.trim(),
    category: pCategory.value.trim(),
    price: Number(pPrice.value),
    stock: Number(pStock.value),
    sku: pSku.value.trim(),
    imageUrl: pImage.value.trim(),
    vibe: pVibe.value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
    description: pDesc.value.trim()
  };

  const created = await adminApi("/api/admin/products", {
    method: "POST",
    body: JSON.stringify(payload)
  });

  if (pImageFile.files?.[0]) {
    await maybeUploadProductImage(created.product.id, pImageFile);
  }

  [pName, pCategory, pPrice, pStock, pSku, pImage, pVibe, pDesc].forEach((el) => {
    el.value = "";
  });
  pImageFile.value = "";

  await Promise.all([loadDashboard(), loadProducts()]);
}

async function openEditModal(productId) {
  const data = await adminApi(`/api/admin/products/${productId}`);
  const p = data.product;
  editingProductId = productId;

  eName.value = p.name || "";
  eCategory.value = p.category || "";
  ePrice.value = p.price;
  eStock.value = p.stock;
  eSku.value = p.sku || "";
  eImageUrl.value = p.imageUrl || "";
  eVibe.value = Array.isArray(p.vibe) ? p.vibe.join(", ") : "";
  eDesc.value = p.description || "";
  eImageFile.value = "";

  editModal.hidden = false;
}

function closeEditModal() {
  editingProductId = null;
  editModal.hidden = true;
}

async function saveEditModal() {
  if (!editingProductId) return;

  const payload = {
    name: eName.value.trim(),
    category: eCategory.value.trim(),
    price: Number(ePrice.value),
    stock: Number(eStock.value),
    sku: eSku.value.trim(),
    imageUrl: eImageUrl.value.trim(),
    vibe: eVibe.value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
    description: eDesc.value.trim()
  };

  await adminApi(`/api/admin/products/${editingProductId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });

  if (eImageFile.files?.[0]) {
    await maybeUploadProductImage(editingProductId, eImageFile);
  }

  closeEditModal();
  await Promise.all([loadDashboard(), loadProducts()]);
}

async function adminLogin() {
  const email = adminEmailInput.value.trim();
  const password = adminPasswordInput.value;

  const data = await fetch("/api/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  }).then(async (res) => {
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || "Login failed");
    return payload;
  });

  setAdminToken(data.token);
  await initializeAdmin();
}

async function adminLogout() {
  try {
    await adminApi("/api/admin/auth/logout", { method: "POST" });
  } catch {}

  setAdminToken("");
  setAdminView(false);
  adminMe.textContent = "";
}

adminLoginBtn.addEventListener("click", () => adminLogin().catch((e) => alert(e.message)));
adminLogoutBtn.addEventListener("click", () => adminLogout());
createProductBtn.addEventListener("click", () => createProduct().catch((e) => alert(e.message)));
refreshProductsBtn.addEventListener("click", () => loadProducts().catch((e) => alert(e.message)));
refreshOrdersBtn.addEventListener("click", () => loadOrders().catch((e) => alert(e.message)));
closeEditModalBtn.addEventListener("click", closeEditModal);
saveEditBtn.addEventListener("click", () => saveEditModal().catch((e) => alert(e.message)));

editModal.addEventListener("click", (event) => {
  if (event.target === editModal) closeEditModal();
});

adminProductSearch.addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadProducts().catch((err) => alert(err.message));
});
adminProductStatus.addEventListener("change", () => loadProducts().catch((e) => alert(e.message)));
orderStatusFilter.addEventListener("change", () => loadOrders().catch((e) => alert(e.message)));

adminProductsTable.addEventListener("click", async (event) => {
  const editBtn = event.target.closest("button[data-edit]");
  if (editBtn) {
    const id = Number(editBtn.dataset.edit);
    openEditModal(id).catch((e) => alert(e.message));
    return;
  }

  const stockSave = event.target.closest("button[data-stock-save]");
  if (stockSave) {
    const id = Number(stockSave.dataset.stockSave);
    const input = adminProductsTable.querySelector(`input[data-stock-input="${id}"]`);
    try {
      await adminApi(`/api/admin/products/${id}/stock`, {
        method: "PATCH",
        body: JSON.stringify({ stock: Number(input.value) })
      });
      await Promise.all([loadDashboard(), loadProducts()]);
    } catch (error) {
      alert(error.message);
    }
    return;
  }

  const toggle = event.target.closest("button[data-toggle-active]");
  if (toggle) {
    const id = Number(toggle.dataset.toggleActive);
    const active = toggle.dataset.active === "true";
    try {
      if (active) {
        await adminApi(`/api/admin/products/${id}`, { method: "DELETE" });
      } else {
        await adminApi(`/api/admin/products/${id}/restore`, { method: "POST" });
      }
      await Promise.all([loadDashboard(), loadProducts()]);
    } catch (error) {
      alert(error.message);
    }
    return;
  }

  const del = event.target.closest("button[data-delete]");
  if (del) {
    const id = Number(del.dataset.delete);
    const hard = window.confirm("Hard delete this product permanently?");
    try {
      await adminApi(`/api/admin/products/${id}${hard ? "?hard=true" : ""}`, { method: "DELETE" });
      await Promise.all([loadDashboard(), loadProducts()]);
    } catch (error) {
      alert(error.message);
    }
  }
});

adminOrdersTable.addEventListener("click", async (event) => {
  const btn = event.target.closest("button[data-save-order]");
  if (!btn) return;

  const id = Number(btn.dataset.saveOrder);
  const select = adminOrdersTable.querySelector(`select[data-order-status="${id}"]`);
  try {
    await adminApi(`/api/admin/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: select.value })
    });
    await Promise.all([loadDashboard(), loadOrders(), loadProducts()]);
  } catch (error) {
    alert(error.message);
  }
});

async function initializeAdmin() {
  try {
    const me = await adminApi("/api/admin/me");
    setAdminView(true);
    adminMe.textContent = `Logged in as ${me.admin.name} (${me.admin.email})`;
    await Promise.all([loadDashboard(), loadProducts(), loadUsers(), loadOrders()]);
  } catch (error) {
    if (error.status === 401) {
      setAdminToken("");
      setAdminView(false);
      return;
    }
    alert(error.message);
  }
}

initializeAdmin();
