# NovaCart AI: Beginner Step-by-Step Documentation

This guide explains:
- What was built
- Which technologies were used
- How the project is structured
- How to run it locally
- How each major feature was implemented
- How a beginner can rebuild a similar project

## 1) Project Overview

NovaCart AI is a full-stack shopping web app with:
- Customer storefront (home, shop, product detail, cart, account)
- AI-assisted product recommendations
- Admin dashboard to manage products, stock, users, and orders
- Local persistent storage (JSON file)
- Product image upload from admin UI

## 2) Technologies Used

Backend:
- Node.js
- Express.js
- Built-in Node modules:
  - `fs` (file storage)
  - `path` (safe file paths)
  - `crypto` (password hashing, token generation)

Frontend:
- HTML (multi-page app, not React/Vue)
- CSS (single shared stylesheet)
- Vanilla JavaScript (page-specific scripts + shared utility script)

Data storage:
- Local JSON file: `data/store.json`
- Uploaded images: `public/uploads/`

Optional AI:
- OpenAI Responses API through `OPENAI_API_KEY`
- Local fallback recommendation logic if no API key

## 3) High-Level Architecture

1. Browser requests HTML/CSS/JS from `public/`
2. Frontend JS calls backend API routes (`/api/...`)
3. Backend reads/writes data in `data/store.json`
4. Backend returns JSON responses
5. Frontend updates UI based on API data

Because frontend and backend are in one repo and one server, this is a monolithic full-stack app.

## 4) Folder and File Structure

Top-level:
- `server.js`: Main backend server and API logic
- `package.json`: Dependencies and scripts
- `README.md`: Quick-start documentation
- `docs/BEGINNER_GUIDE.md`: This detailed guide
- `data/store.json`: Runtime database file
- `public/`: Frontend files

Frontend pages:
- `public/index.html` + `public/home.js`
- `public/shop.html` + `public/shop.js`
- `public/product.html` + `public/product.js`
- `public/cart.html` + `public/cart.js`
- `public/account.html` + `public/account.js`
- `public/admin.html` + `public/admin.js`
- `public/common.js` (shared helper functions)
- `public/styles.css` (global styles)

## 5) Setup for a Beginner

Prerequisites:
- Install Node.js (LTS recommended)
- Install Git

Run locally:
```bash
npm install
npm run dev
```

Open:
- `http://localhost:3000`

## 6) Environment Variables

Optional variables:
- `OPENAI_API_KEY` (for real AI responses)
- `OPENAI_MODEL` (default: `gpt-4.1-mini`)
- `ADMIN_NAME`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `PORT` (default: `3000`)

Example:
```bash
export ADMIN_EMAIL="admin@yourstore.com"
export ADMIN_PASSWORD="strong-password"
export OPENAI_API_KEY="your_key"
npm run dev
```

## 7) How Authentication Works

Customer auth:
- Register/Login creates a random bearer token
- Token stored in `db.sessions` (inside JSON file)
- Frontend stores token in `localStorage`
- Requests include `Authorization: Bearer <token>`

Admin auth:
- Separate login endpoint and token store (`db.adminSessions`)
- Separate middleware `requireAdminAuth`
- Keeps admin and customer sessions isolated

Security note for beginners:
- This is okay for learning/prototyping
- Production apps should use stronger session management, DB-backed auth, rate limits, and hardened security

## 8) How Product Management Was Built

Core product fields:
- `id`, `sku`, `name`, `category`, `price`, `stock`
- `description`, `vibe`, `imageUrl`
- `isActive`, timestamps

Admin product APIs:
- Create product
- Update any product fields
- Update stock quickly
- Soft delete (archive)
- Restore
- Hard delete

Image upload:
- Admin UI reads selected image file
- Converts to Base64 data URL (browser `FileReader`)
- Sends to backend endpoint `/api/admin/products/:id/image`
- Backend validates mime type + size, writes file to `public/uploads`
- Product `imageUrl` updated automatically

## 9) How Shopping Flow Works

Customer flow:
1. Browse products in `shop.html` or click featured cards
2. Open dedicated product page (`product.html?id=...`)
3. Add to cart or Buy Now
4. Checkout reduces stock and creates order

Cart logic:
- Cart is user-specific (`user.cart`)
- Checkout validates stock before completing
- Order stores item snapshot (name, price, qty, total)

## 10) How AI Features Work

Recommendation engine:
- Tokenizes query text
- Scores products against text + user preferences
- Returns top ranked products with confidence scores

Chat assistant:
- If `OPENAI_API_KEY` exists: call OpenAI
- Else: local fallback response generator

## 11) How Admin Dashboard Works

`admin.html` sections:
- Admin login
- Dashboard summary cards
- Product table with edit actions
- User table
- Order management with status update

`admin.js` handles:
- Login/logout token lifecycle
- Data loading from admin APIs
- Product create/edit/image upload
- Stock save, archive/restore/delete actions
- Order status updates

## 12) How Product Details Page Works

`product.html` + `product.js`:
- Reads `id` from URL query param
- Calls `/api/products/:productId`
- Renders full product details
- `Add to Cart` button
- `Buy Now` button:
  - Adds to cart
  - Calls checkout
  - Redirects to orders

All product cards across app now link to this page.

## 13) Beginner Rebuild Plan (From Scratch)

If you want to recreate this from zero, do it in this order:

1. Create Node + Express server
2. Serve static files from `/public`
3. Add `/api/products` and basic product list
4. Build shop page and render products
5. Add auth (register/login) with bearer token
6. Add cart endpoints and cart page
7. Add checkout endpoint and order history
8. Add admin auth + product CRUD
9. Add image upload endpoint and UI integration
10. Add product detail page
11. Improve styling and UX
12. Add optional AI integration

## 14) Common Mistakes to Avoid

- Forgetting to persist data after updates (`persist()`)
- Mixing admin and customer tokens
- Not validating user input on backend
- Not checking stock before checkout
- Hardcoding secrets in code
- Committing runtime files (`data/store.json`, uploads, `.env`)

## 15) Git Workflow (Beginner Friendly)

Typical flow:
```bash
git add .
git commit -m "Describe what changed"
git push
```

Use feature branches later as you grow:
```bash
git checkout -b feature/product-reviews
```

## 16) What to Improve Next

- Move from JSON file to real DB (PostgreSQL/MySQL/MongoDB)
- Add pagination and search indexing
- Add payment gateway integration
- Add user roles and stronger authorization
- Add automated tests
- Add CI/CD deployment pipeline

---

If you are a beginner, this project is already a strong full-stack portfolio base:
- Backend APIs
- Admin panel
- Auth
- State + data flow
- Real file upload
- Multi-page frontend
