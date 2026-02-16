(function () {
  const TOKEN_KEY = "novacart_token";

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "Request failed");
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function money(v) {
    return `$${Number(v || 0).toFixed(2)}`;
  }

  function escapeHTML(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  async function getMe() {
    const token = getToken();
    if (!token) return null;
    try {
      const data = await api("/api/me");
      return data.user || null;
    } catch {
      setToken("");
      return null;
    }
  }

  async function updateCartBadge() {
    const badges = document.querySelectorAll("[data-cart-count]");
    if (!badges.length) return;

    let count = 0;
    try {
      const token = getToken();
      if (token) {
        const cart = await api("/api/cart");
        count = (cart.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
      }
    } catch {
      count = 0;
    }

    badges.forEach((el) => {
      el.textContent = String(count);
    });
  }

  async function bindGlobalHeader() {
    const user = await getMe();
    const accountLink = document.getElementById("accountLink");
    const logoutBtn = document.getElementById("logoutBtn");

    if (accountLink) {
      accountLink.textContent = user ? `Hello, ${user.name}` : "Hello, Sign in";
    }

    if (logoutBtn) {
      logoutBtn.hidden = !user;
      logoutBtn.onclick = async () => {
        try {
          await api("/api/auth/logout", { method: "POST" });
        } catch {}
        setToken("");
        window.location.href = "/account.html";
      };
    }

    await updateCartBadge();
    return user;
  }

  window.Nova = {
    api,
    money,
    escapeHTML,
    getToken,
    setToken,
    getMe,
    updateCartBadge,
    bindGlobalHeader
  };
})();
