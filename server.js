const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
const UPLOAD_DIR = path.join(__dirname, "public", "uploads");
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

const DEFAULT_ADMIN_NAME = process.env.ADMIN_NAME || "Platform Admin";
const DEFAULT_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@novacart.local").toLowerCase();
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "public")));

const seedProducts = [
  {
    id: 1,
    name: "Aether Runner Pro",
    category: "shoes",
    price: 119,
    stock: 32,
    vibe: ["sporty", "modern", "lightweight", "daily use"],
    description: "Breathable performance sneakers for long city days."
  },
  {
    id: 2,
    name: "Nimbus Noise-Cancel Headphones",
    category: "electronics",
    price: 189,
    stock: 21,
    vibe: ["premium", "travel", "work", "focus"],
    description: "Immersive sound with active noise cancellation."
  },
  {
    id: 3,
    name: "Aurora Smartwatch X",
    category: "wearables",
    price: 229,
    stock: 19,
    vibe: ["fitness", "connected", "sleek", "health"],
    description: "Track workouts, sleep, and notifications in style."
  },
  {
    id: 4,
    name: "TerraBlend Minimal Backpack",
    category: "bags",
    price: 79,
    stock: 45,
    vibe: ["minimal", "travel", "office", "durable"],
    description: "Clean design backpack with laptop sleeve and smart pockets."
  },
  {
    id: 5,
    name: "Luma Home Diffuser",
    category: "home",
    price: 49,
    stock: 40,
    vibe: ["wellness", "calm", "aesthetic", "smart home"],
    description: "App-controlled aroma diffuser with adaptive mist modes."
  },
  {
    id: 6,
    name: "VoltCharge 3-in-1 Dock",
    category: "electronics",
    price: 89,
    stock: 38,
    vibe: ["tech", "desk setup", "fast charging", "clean"],
    description: "Charge phone, watch, and earbuds in one dock."
  },
  {
    id: 7,
    name: "Strata Ergo Mechanical Keyboard",
    category: "electronics",
    price: 139,
    stock: 26,
    vibe: ["productivity", "typing", "desk setup", "premium"],
    description: "Tactile mechanical keyboard designed for long work sessions."
  },
  {
    id: 8,
    name: "Cinder Thermal Bottle",
    category: "lifestyle",
    price: 34,
    stock: 55,
    vibe: ["outdoor", "minimal", "daily use", "eco"],
    description: "Double-wall steel bottle that keeps drinks cold for 24 hours."
  }
];

function tokenize(text = "") {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, digest) {
  const [salt, hash] = String(digest || "").split(":");
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
}

function toInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.floor(n);
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function nowISO() {
  return new Date().toISOString();
}

function productText(product) {
  return [product.name, product.category, product.description, ...(product.vibe || [])]
    .join(" ")
    .toLowerCase();
}

function normalizeVibe(vibe) {
  if (Array.isArray(vibe)) {
    return vibe.map((v) => String(v).trim()).filter(Boolean).slice(0, 20);
  }
  if (typeof vibe === "string") {
    return vibe
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  return [];
}

function normalizeProduct(input, fallbackId) {
  const timestamp = nowISO();
  return {
    id: toInt(input.id, fallbackId),
    sku: String(input.sku || `SKU-${toInt(input.id, fallbackId)}`).trim(),
    name: String(input.name || "").trim(),
    category: String(input.category || "general").trim().toLowerCase(),
    price: Number(toNumber(input.price, 0).toFixed(2)),
    stock: Math.max(0, toInt(input.stock, 0)),
    vibe: normalizeVibe(input.vibe),
    description: String(input.description || "").trim(),
    imageUrl: String(input.imageUrl || "").trim(),
    isActive: input.isActive !== false,
    createdAt: input.createdAt || timestamp,
    updatedAt: input.updatedAt || timestamp,
    archivedAt: input.archivedAt || null
  };
}

function sanitizeProductInput(body, { partial = false } = {}) {
  const payload = {};

  if (body.name !== undefined) payload.name = String(body.name).trim();
  if (body.category !== undefined) payload.category = String(body.category).trim().toLowerCase();
  if (body.description !== undefined) payload.description = String(body.description).trim();
  if (body.vibe !== undefined) payload.vibe = normalizeVibe(body.vibe);
  if (body.imageUrl !== undefined) payload.imageUrl = String(body.imageUrl).trim();
  if (body.sku !== undefined) payload.sku = String(body.sku).trim().toUpperCase();
  if (body.price !== undefined) payload.price = Number(toNumber(body.price, -1).toFixed(2));
  if (body.stock !== undefined) payload.stock = Math.max(0, toInt(body.stock, -1));
  if (body.isActive !== undefined) payload.isActive = Boolean(body.isActive);

  if (!partial) {
    const required = ["name", "category", "price", "stock", "description"];
    for (const field of required) {
      if (payload[field] === undefined) return { error: `${field} is required` };
    }
  }

  if (payload.name !== undefined && payload.name.length < 2) return { error: "name must be at least 2 chars" };
  if (payload.category !== undefined && payload.category.length < 2) {
    return { error: "category must be at least 2 chars" };
  }
  if (payload.description !== undefined && payload.description.length < 8) {
    return { error: "description must be at least 8 chars" };
  }
  if (payload.price !== undefined && payload.price < 0) return { error: "price must be >= 0" };
  if (payload.stock !== undefined && payload.stock < 0) return { error: "stock must be >= 0" };

  return { payload };
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const normalized = seedProducts.map((p) => normalizeProduct(p, p.id));
    const base = {
      nextOrderId: 1,
      nextUserId: 1,
      nextProductId: normalized.length + 1,
      nextAdminId: 1,
      products: normalized,
      users: [],
      admins: [],
      sessions: {},
      adminSessions: {},
      orders: []
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(base, null, 2));
    return base;
  }

  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const parsed = JSON.parse(raw);

  parsed.products = (parsed.products || seedProducts).map((p, idx) => normalizeProduct(p, idx + 1));
  parsed.users = parsed.users || [];
  parsed.admins = parsed.admins || [];
  parsed.sessions = parsed.sessions || {};
  parsed.adminSessions = parsed.adminSessions || {};
  parsed.orders = parsed.orders || [];

  parsed.nextOrderId = parsed.nextOrderId || Math.max(1, ...parsed.orders.map((o) => toInt(o.id, 0) + 1));
  parsed.nextUserId = parsed.nextUserId || Math.max(1, ...parsed.users.map((u) => toInt(u.id, 0) + 1));
  parsed.nextProductId = parsed.nextProductId || Math.max(1, ...parsed.products.map((p) => toInt(p.id, 0) + 1));
  parsed.nextAdminId = parsed.nextAdminId || Math.max(1, ...parsed.admins.map((a) => toInt(a.id, 0) + 1));

  return parsed;
}

let db = ensureDataFile();

function persist() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

function ensureDefaultAdmin() {
  if (db.admins.length > 0) return;

  db.admins.push({
    id: db.nextAdminId++,
    name: DEFAULT_ADMIN_NAME,
    email: DEFAULT_ADMIN_EMAIL,
    passwordHash: hashPassword(DEFAULT_ADMIN_PASSWORD),
    createdAt: nowISO()
  });
  persist();

  console.log(`Default admin created: ${DEFAULT_ADMIN_EMAIL}`);
  console.log("Set ADMIN_EMAIL/ADMIN_PASSWORD env vars in production.");
}

ensureDefaultAdmin();

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferences: user.preferences || { categories: {}, tokens: {} }
  };
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    createdAt: admin.createdAt
  };
}

function getBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return "";
  return auth.slice(7).trim();
}

function getUserByToken(token) {
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find((user) => user.id === userId) || null;
}

function getAdminByToken(token) {
  const adminId = db.adminSessions[token];
  if (!adminId) return null;
  return db.admins.find((admin) => admin.id === adminId) || null;
}

function requireAuth(req, res, next) {
  const token = getBearerToken(req);
  const user = getUserByToken(token);
  if (!token || !user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  req.token = token;
  req.user = user;
  return next();
}

function requireAdminAuth(req, res, next) {
  const token = getBearerToken(req);
  const admin = getAdminByToken(token);
  if (!token || !admin) {
    return res.status(401).json({ error: "Admin authentication required" });
  }
  req.adminToken = token;
  req.admin = admin;
  return next();
}

function updatePreferencesFromProduct(user, product, weight = 1) {
  user.preferences = user.preferences || { categories: {}, tokens: {} };
  user.preferences.categories[product.category] =
    (user.preferences.categories[product.category] || 0) + weight;

  for (const token of tokenize(`${product.name} ${product.description} ${product.vibe.join(" ")}`)) {
    user.preferences.tokens[token] = (user.preferences.tokens[token] || 0) + weight;
  }
}

function addInteraction(user, product, type) {
  user.interactions = user.interactions || [];
  user.interactions.unshift({ productId: product.id, type, at: Date.now() });
  user.interactions = user.interactions.slice(0, 100);
  updatePreferencesFromProduct(user, product, type === "purchase" ? 5 : 2);
}

function scoreProduct(product, queryTokens, user) {
  const fields = productText(product);
  let score = 0;

  for (const token of queryTokens) {
    if (fields.includes(token)) score += 3;
    if (token.length > 4 && fields.includes(token.slice(0, 4))) score += 1;
  }

  if (user?.preferences?.categories?.[product.category]) {
    score += Math.min(6, user.preferences.categories[product.category] * 0.3);
  }

  const tokenPrefs = user?.preferences?.tokens || {};
  for (const token of Object.keys(tokenPrefs)) {
    if (fields.includes(token)) score += Math.min(4, tokenPrefs[token] * 0.05);
  }

  if (product.stock < 5) score -= 1;
  return score;
}

function recommend(query, user, limit = 4) {
  const tokens = tokenize(query);
  const ranked = db.products
    .filter((product) => product.stock > 0 && product.isActive)
    .map((item) => ({ item, score: scoreProduct(item, tokens, user) }))
    .sort((a, b) => b.score - a.score || a.item.price - b.item.price)
    .slice(0, limit)
    .map(({ item, score }) => ({
      ...item,
      confidence: Number((Math.min(0.98, 0.45 + score * 0.04)).toFixed(2))
    }));

  if (!ranked.length) return [];
  if (tokens.length === 0) {
    return ranked.map((item) => ({ ...item, confidence: Math.max(item.confidence, 0.58) }));
  }
  return ranked;
}

function getCartDetail(user) {
  const entries = Object.entries(user.cart || {});
  const items = entries
    .map(([productId, qty]) => {
      const product = db.products.find((p) => p.id === Number(productId));
      if (!product || qty <= 0) return null;
      return {
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: qty,
        stock: product.stock,
        isActive: product.isActive,
        lineTotal: Number((product.price * qty).toFixed(2))
      };
    })
    .filter(Boolean);

  const total = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  return { items, total };
}

function removeProductFromAllCarts(productId) {
  for (const user of db.users) {
    if (user.cart && user.cart[productId]) {
      delete user.cart[productId];
    }
  }
}

function parseDataUrlImage(dataUrl) {
  const match = String(dataUrl || "").match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;

  const mime = match[1].toLowerCase();
  const base64 = match[2];
  const extByMime = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif"
  };

  const ext = extByMime[mime];
  if (!ext) return null;

  const buffer = Buffer.from(base64, "base64");
  if (!buffer.length || buffer.length > 6 * 1024 * 1024) return null;
  return { buffer, ext };
}

function userOrders(userId) {
  return db.orders.filter((order) => order.userId === userId);
}

const ORDER_STATUSES = [
  "pending",
  "paid",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded"
];
const PAYMENT_METHODS = ["card", "upi", "paypal", "cod", "wallet", "unprovided"];

async function callOpenAIShoppingAssistant(userMessage, picks, user) {
  if (!OPENAI_API_KEY) return null;

  const pickSummary = picks
    .map((p) => `${p.name} ($${p.price}, stock ${p.stock}, confidence ${Math.round(p.confidence * 100)}%)`)
    .join("; ");

  const systemPrompt =
    "You are an AI shopping assistant. Be concise, practical, and recommend products from the provided shortlist only. Include budget and use-case guidance.";

  const userContext = user
    ? `User profile: ${user.name}, top categories: ${JSON.stringify(user.preferences?.categories || {})}.`
    : "User is not logged in.";

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `${userContext}\nCustomer request: ${userMessage}\nShortlist: ${pickSummary}`
        }
      ]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI API error: ${response.status} ${errorText}`);
  }

  const payload = await response.json();
  if (payload.output_text) return payload.output_text;

  const parts = [];
  for (const item of payload.output || []) {
    for (const content of item.content || []) {
      if (content.type === "output_text" && content.text) {
        parts.push(content.text);
      }
    }
  }
  return parts.join("\n").trim() || null;
}

function fallbackChat(userMessage, picks) {
  const list = picks.map((p) => `- ${p.name} ($${p.price}) - ${p.description}`).join("\n");
  return [
    "I analyzed your request and built a shortlist.",
    "",
    "Top picks:",
    list,
    "",
    `Reasoning: matched intent tokens from \"${userMessage}\" and preference signals.`,
    "Tip: include budget and specific category for tighter recommendations."
  ].join("\n");
}

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!name || !email || password.length < 6) {
    return res.status(400).json({ error: "name, email and password(min 6 chars) are required" });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const user = {
    id: db.nextUserId++,
    name,
    email,
    passwordHash: hashPassword(password),
    createdAt: nowISO(),
    cart: {},
    preferences: { categories: {}, tokens: {} },
    interactions: []
  };

  db.users.push(user);
  const token = crypto.randomBytes(24).toString("hex");
  db.sessions[token] = user.id;
  persist();

  return res.status(201).json({ token, user: publicUser(user) });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  const user = db.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const token = crypto.randomBytes(24).toString("hex");
  db.sessions[token] = user.id;
  persist();

  return res.json({ token, user: publicUser(user) });
});

app.post("/api/auth/logout", requireAuth, (req, res) => {
  delete db.sessions[req.token];
  persist();
  res.json({ ok: true });
});

app.get("/api/me", requireAuth, (req, res) => {
  const cart = getCartDetail(req.user);
  res.json({ user: publicUser(req.user), cartCount: cart.items.length });
});

app.post("/api/admin/auth/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  const admin = db.admins.find((a) => a.email === email);
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return res.status(401).json({ error: "Invalid admin credentials" });
  }

  const token = crypto.randomBytes(24).toString("hex");
  db.adminSessions[token] = admin.id;
  persist();

  res.json({ token, admin: publicAdmin(admin) });
});

app.get("/api/admin/me", requireAdminAuth, (req, res) => {
  res.json({ admin: publicAdmin(req.admin) });
});

app.post("/api/admin/auth/logout", requireAdminAuth, (req, res) => {
  delete db.adminSessions[req.adminToken];
  persist();
  res.json({ ok: true });
});

app.get("/api/admin/dashboard", requireAdminAuth, (req, res) => {
  const activeProducts = db.products.filter((p) => p.isActive);
  const lowStockProducts = activeProducts.filter((p) => p.stock <= 5);
  const paidOrders = db.orders.filter((o) => o.status !== "cancelled" && o.status !== "refunded");

  const revenue = Number(paidOrders.reduce((sum, order) => sum + Number(order.total || 0), 0).toFixed(2));

  const now = Date.now();
  const dayAgo = now - 24 * 60 * 60 * 1000;
  const ordersLast24h = db.orders.filter((o) => new Date(o.createdAt).getTime() >= dayAgo).length;

  const categoryBreakdown = {};
  for (const product of activeProducts) {
    categoryBreakdown[product.category] = (categoryBreakdown[product.category] || 0) + 1;
  }

  res.json({
    summary: {
      totalProducts: db.products.length,
      activeProducts: activeProducts.length,
      inactiveProducts: db.products.length - activeProducts.length,
      lowStockProducts: lowStockProducts.length,
      totalUsers: db.users.length,
      totalOrders: db.orders.length,
      revenue,
      ordersLast24h
    },
    lowStock: lowStockProducts.slice(0, 20),
    recentOrders: db.orders.slice(0, 10),
    categoryBreakdown
  });
});

app.get("/api/admin/products", requireAdminAuth, (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const category = String(req.query.category || "").trim().toLowerCase();
  const status = String(req.query.status || "all").trim().toLowerCase();

  let items = db.products.filter((p) => {
    if (q && !productText(p).includes(q)) return false;
    if (category && p.category !== category) return false;
    if (status === "active" && !p.isActive) return false;
    if (status === "inactive" && p.isActive) return false;
    return true;
  });

  items = items.sort((a, b) => b.id - a.id);
  res.json({ items });
});

app.get("/api/admin/products/:productId", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product });
});

app.post("/api/admin/products", requireAdminAuth, (req, res) => {
  const { payload, error } = sanitizeProductInput(req.body, { partial: false });
  if (error) return res.status(400).json({ error });

  const product = normalizeProduct(
    {
      ...payload,
      id: db.nextProductId,
      sku: payload.sku || `SKU-${db.nextProductId}`,
      createdAt: nowISO(),
      updatedAt: nowISO(),
      archivedAt: null
    },
    db.nextProductId
  );

  db.nextProductId += 1;
  db.products.push(product);
  persist();

  res.status(201).json({ product });
});

app.patch("/api/admin/products/:productId", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });

  const { payload, error } = sanitizeProductInput(req.body, { partial: true });
  if (error) return res.status(400).json({ error });

  Object.assign(product, payload);
  product.updatedAt = nowISO();
  if (payload.isActive === false) product.archivedAt = product.archivedAt || nowISO();
  if (payload.isActive === true) product.archivedAt = null;

  persist();
  res.json({ product });
});

app.patch("/api/admin/products/:productId/stock", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const stock = Math.max(0, toInt(req.body?.stock, -1));
  if (stock < 0) return res.status(400).json({ error: "stock is required" });

  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });

  product.stock = stock;
  product.updatedAt = nowISO();
  persist();

  res.json({ product });
});

app.delete("/api/admin/products/:productId", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });

  const hardDelete = String(req.query.hard || "false") === "true";

  if (hardDelete) {
    db.products = db.products.filter((p) => p.id !== productId);
    removeProductFromAllCarts(productId);
    persist();
    return res.json({ ok: true, mode: "hard" });
  }

  product.isActive = false;
  product.archivedAt = nowISO();
  product.updatedAt = nowISO();
  removeProductFromAllCarts(productId);
  persist();

  res.json({ ok: true, mode: "soft", product });
});

app.post("/api/admin/products/:productId/restore", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });

  product.isActive = true;
  product.archivedAt = null;
  product.updatedAt = nowISO();
  persist();

  res.json({ product });
});

app.post("/api/admin/products/:productId/image", requireAdminAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: "Product not found" });

  const parsed = parseDataUrlImage(req.body?.dataUrl);
  if (!parsed) {
    return res.status(400).json({ error: "Invalid image data. Use PNG/JPG/WEBP/GIF base64 data URL <= 6MB." });
  }

  const filename = `product-${productId}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${parsed.ext}`;
  const outputPath = path.join(UPLOAD_DIR, filename);
  fs.writeFileSync(outputPath, parsed.buffer);

  product.imageUrl = `/uploads/${filename}`;
  product.updatedAt = nowISO();
  persist();

  res.status(201).json({ imageUrl: product.imageUrl, product });
});

app.get("/api/admin/users", requireAdminAuth, (_req, res) => {
  const items = db.users.map((user) => {
    const orders = userOrders(user.id);
    const totalSpent = Number(
      orders
        .filter((order) => order.status !== "cancelled" && order.status !== "refunded")
        .reduce((sum, order) => sum + Number(order.total || 0), 0)
        .toFixed(2)
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      cartItems: Object.values(user.cart || {}).reduce((sum, qty) => sum + toInt(qty, 0), 0),
      ordersCount: orders.length,
      totalSpent
    };
  });

  res.json({ users: items });
});

app.get("/api/admin/users/:userId", requireAdminAuth, (req, res) => {
  const userId = toInt(req.params.userId, 0);
  const user = db.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const orders = userOrders(user.id);
  const cart = getCartDetail(user);

  res.json({
    user: publicUser(user),
    cart,
    orders
  });
});

app.get("/api/admin/orders", requireAdminAuth, (req, res) => {
  const status = String(req.query.status || "").trim().toLowerCase();
  const userId = toInt(req.query.userId, 0);
  const limit = Math.max(1, Math.min(200, toInt(req.query.limit, 100)));

  let orders = db.orders;
  if (status) orders = orders.filter((o) => String(o.status).toLowerCase() === status);
  if (userId > 0) orders = orders.filter((o) => o.userId === userId);

  orders = orders.slice(0, limit);
  res.json({ orders });
});

app.patch("/api/admin/orders/:orderId/status", requireAdminAuth, (req, res) => {
  const orderId = toInt(req.params.orderId, 0);
  const status = String(req.body?.status || "").trim().toLowerCase();

  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${ORDER_STATUSES.join(", ")}` });
  }

  const order = db.orders.find((o) => o.id === orderId);
  if (!order) return res.status(404).json({ error: "Order not found" });

  if (order.status === status) {
    return res.json({ order });
  }

  if (status === "cancelled" && order.inventoryAdjusted !== false) {
    for (const item of order.items || []) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) product.stock += item.quantity;
    }
    order.inventoryAdjusted = false;
  }

  if (status !== "cancelled" && order.inventoryAdjusted === false) {
    for (const item of order.items || []) {
      const product = db.products.find((p) => p.id === item.productId);
      if (!product || product.stock < item.quantity) {
        return res
          .status(400)
          .json({ error: `Cannot reactivate order, insufficient stock for product ${item.productId}` });
      }
    }

    for (const item of order.items || []) {
      const product = db.products.find((p) => p.id === item.productId);
      product.stock -= item.quantity;
    }
    order.inventoryAdjusted = true;
  }

  order.status = status;
  order.updatedAt = nowISO();
  persist();

  res.json({ order });
});

app.get("/api/products", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  const category = String(req.query.category || "").trim().toLowerCase();
  const minPrice = Number(req.query.minPrice || 0);
  const maxPrice = Number(req.query.maxPrice || Number.MAX_SAFE_INTEGER);
  const sort = String(req.query.sort || "featured");

  let items = db.products.filter((product) => {
    if (!product.isActive) return false;
    if (category && product.category !== category) return false;
    if (product.price < minPrice || product.price > maxPrice) return false;
    if (q && !productText(product).includes(q)) return false;
    return true;
  });

  if (sort === "price-asc") items = items.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") items = items.sort((a, b) => b.price - a.price);
  if (sort === "stock") items = items.sort((a, b) => b.stock - a.stock);

  res.json({ items });
});

app.get("/api/products/:productId", (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const product = db.products.find((p) => p.id === productId && p.isActive);
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product });
});

app.post("/api/recommend", (req, res) => {
  const query = String(req.body?.query || "");
  const token = getBearerToken(req);
  const user = getUserByToken(token);
  const picks = recommend(query, user, 4);

  if (user) {
    for (const product of picks) addInteraction(user, product, "recommend");
    persist();
  }

  res.json({ picks });
});

app.post("/api/chat", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message) return res.status(400).json({ error: "message is required" });

  const token = getBearerToken(req);
  const user = getUserByToken(token);
  const picks = recommend(message, user, 4);

  if (user) {
    for (const product of picks) addInteraction(user, product, "chat");
    persist();
  }

  let reply = "";
  let provider = "local";

  try {
    const aiText = await callOpenAIShoppingAssistant(message, picks, user);
    if (aiText) {
      reply = aiText;
      provider = "openai";
    }
  } catch (error) {
    console.error(error.message);
  }

  if (!reply) reply = fallbackChat(message, picks);
  res.json({ reply, picks, provider });
});

app.get("/api/personalized", requireAuth, (req, res) => {
  const picks = recommend("", req.user, 6);
  res.json({ picks });
});

app.get("/api/cart", requireAuth, (req, res) => {
  res.json(getCartDetail(req.user));
});

app.post("/api/cart/items", requireAuth, (req, res) => {
  const productId = toInt(req.body?.productId, 0);
  const quantity = toInt(req.body?.quantity, 1);
  if (productId <= 0 || quantity <= 0) {
    return res.status(400).json({ error: "productId and quantity are required" });
  }

  const product = db.products.find((p) => p.id === productId);
  if (!product || !product.isActive) return res.status(404).json({ error: "Product not found" });

  const current = req.user.cart[productId] || 0;
  const nextQty = current + quantity;
  if (nextQty > product.stock) {
    return res.status(400).json({ error: `Only ${product.stock} items available` });
  }

  req.user.cart[productId] = nextQty;
  addInteraction(req.user, product, "cart");
  persist();

  return res.status(201).json(getCartDetail(req.user));
});

app.patch("/api/cart/items/:productId", requireAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  const quantity = toInt(req.body?.quantity, 0);

  if (productId <= 0 || quantity < 0) {
    return res.status(400).json({ error: "Invalid productId or quantity" });
  }

  const product = db.products.find((p) => p.id === productId);
  if (!product || !product.isActive) return res.status(404).json({ error: "Product not found" });

  if (quantity === 0) {
    delete req.user.cart[productId];
  } else {
    if (quantity > product.stock) {
      return res.status(400).json({ error: `Only ${product.stock} items available` });
    }
    req.user.cart[productId] = quantity;
  }

  persist();
  return res.json(getCartDetail(req.user));
});

app.delete("/api/cart/items/:productId", requireAuth, (req, res) => {
  const productId = toInt(req.params.productId, 0);
  if (productId <= 0) return res.status(400).json({ error: "Invalid productId" });

  delete req.user.cart[productId];
  persist();
  return res.json(getCartDetail(req.user));
});

app.post("/api/checkout", requireAuth, (req, res) => {
  const cart = getCartDetail(req.user);
  if (!cart.items.length) return res.status(400).json({ error: "Cart is empty" });

  const inputShipping = req.body?.shippingAddress || null;
  const inputPaymentMethod = String(req.body?.paymentMethod || "unprovided").trim().toLowerCase();
  if (!PAYMENT_METHODS.includes(inputPaymentMethod)) {
    return res.status(400).json({ error: `paymentMethod must be one of: ${PAYMENT_METHODS.join(", ")}` });
  }

  let shippingAddress = null;
  if (inputShipping) {
    shippingAddress = {
      fullName: String(inputShipping.fullName || "").trim(),
      addressLine1: String(inputShipping.addressLine1 || "").trim(),
      addressLine2: String(inputShipping.addressLine2 || "").trim(),
      city: String(inputShipping.city || "").trim(),
      state: String(inputShipping.state || "").trim(),
      postalCode: String(inputShipping.postalCode || "").trim(),
      country: String(inputShipping.country || "").trim()
    };

    if (
      !shippingAddress.fullName ||
      !shippingAddress.addressLine1 ||
      !shippingAddress.city ||
      !shippingAddress.state ||
      !shippingAddress.postalCode ||
      !shippingAddress.country
    ) {
      return res.status(400).json({ error: "Incomplete shippingAddress details" });
    }
  }

  for (const item of cart.items) {
    if (!item.isActive) return res.status(400).json({ error: `${item.name} is currently unavailable` });
    if (item.quantity > item.stock) {
      return res.status(400).json({ error: `Insufficient stock for ${item.name}` });
    }
  }

  for (const item of cart.items) {
    const product = db.products.find((p) => p.id === item.productId);
    product.stock -= item.quantity;
    product.updatedAt = nowISO();
    addInteraction(req.user, product, "purchase");
  }

  const order = {
    id: db.nextOrderId++,
    userId: req.user.id,
    items: cart.items.map((item) => ({
      productId: item.productId,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      lineTotal: item.lineTotal
    })),
    total: cart.total,
    status: "paid",
    paymentMethod: inputPaymentMethod,
    shippingAddress,
    inventoryAdjusted: true,
    createdAt: nowISO(),
    updatedAt: nowISO()
  };

  db.orders.unshift(order);
  req.user.cart = {};
  persist();

  return res.status(201).json({ order });
});

app.get("/api/orders", requireAuth, (req, res) => {
  const orders = db.orders.filter((order) => order.userId === req.user.id);
  res.json({ orders });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`AI Shopping app running at http://localhost:${PORT}`);
});
