# NovaCart AI Shopping System

Multi-page AI shopping website with an Amazon-style marketplace layout.

Detailed beginner documentation:
- `docs/BEGINNER_GUIDE.md`

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Pages

- `/` Home page with hero, featured products, and AI assistant
- `/shop.html` Product listing with filters, sorting, and AI query box
- `/cart.html` Cart management and checkout
- `/checkout.html` Shipping + payment checkout page
- `/account.html` Login/register, personalized picks, and order history
- `/product.html?id=<productId>` Product details page with Add to Cart and Buy Now
- `/admin.html` Admin dashboard UI for product, user, order, and platform control

## Features

- Shared header + footer across pages
- Global search bar and category navigation
- Customer auth sessions (register/login/logout)
- Product catalog with stock and filter APIs
- Cart add/remove and checkout flow
- Personalized recommendations from behavior
- AI shopping assistant via `/api/chat`
  - Uses OpenAI if `OPENAI_API_KEY` is set
  - Falls back to local logic when key is missing
- Full admin backend system for platform control
  - Admin auth
  - Product create/update/stock/archive/restore/delete
  - Product image upload from admin UI (stored in `public/uploads`)
  - Users and orders management
  - Dashboard metrics

## Admin backend

Default admin is auto-created if none exists:

- Email: `admin@novacart.local`
- Password: `admin123`

Override via env:

```bash
export ADMIN_NAME="Platform Admin"
export ADMIN_EMAIL="admin@yourstore.com"
export ADMIN_PASSWORD="strong-password"
```

### Admin API routes

- `POST /api/admin/auth/login`
- `POST /api/admin/auth/logout`
- `GET /api/admin/me`
- `GET /api/admin/dashboard`
- `GET /api/admin/products`
- `GET /api/admin/products/:productId`
- `POST /api/admin/products`
- `PATCH /api/admin/products/:productId`
- `PATCH /api/admin/products/:productId/stock`
- `POST /api/admin/products/:productId/image`
- `DELETE /api/admin/products/:productId`
- `POST /api/admin/products/:productId/restore`
- `GET /api/admin/users`
- `GET /api/admin/users/:userId`
- `GET /api/admin/orders`
- `PATCH /api/admin/orders/:orderId/status`

## Optional OpenAI setup

```bash
export OPENAI_API_KEY="your_api_key"
export OPENAI_MODEL="gpt-4.1-mini"
npm run dev
```

## Key files

- `server.js` Backend APIs and persistence
- `data/store.json` Local persistent data
- `public/styles.css` Shared marketplace styling
- `public/common.js` Shared frontend auth/API/header utilities
- `public/home.js`, `public/shop.js`, `public/cart.js`, `public/account.js`, `public/product.js`, `public/admin.js` Page logic
