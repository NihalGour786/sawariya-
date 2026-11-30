# Sawariya Sweets Commerce Architecture

## Product decisions

This document follows the latest supplied product brief. Guest checkout and Cash on Delivery (COD) are included, superseding the earlier account-required and online-only decisions. Customers may still create an account for saved addresses, order history, wishlist, and faster checkout. Only a configured owner/staff account may access operations APIs.

## Current implementation

The repository currently has a React/Vite storefront, an Express API, and optional Mongoose persistence. Implemented foundations include product browsing, cart persistence, profile/password accounts, Twilio Verify signup hooks, Razorpay order/signature verification, a first owner-only product/order dashboard, and delivery lookup hooks. Local development can fall back to generated sample products and in-memory records. Production startup is gated on required environment settings.

The current implementation is not yet a complete production commerce system. Product data, ratings/reviews, store content, and some merchandising are sample content. Inventory quantities, transactional stock reservation, order history, refunds, webhooks, staff permissions, notification delivery, and deployment are not complete. Never publish generated reviews or sample business details as real.

## Target repository boundaries

```text
client/src/
  app/                 router, app shell, route guards
  features/storefront/ home, catalog, search, merchandising
  features/products/   product detail, variant selection, reviews
  features/cart/       persistent cart, pricing preview, coupons
  features/checkout/   address, delivery slot, payment selection
  features/account/    OTP auth, profile, addresses, orders
  features/admin/      dashboard, catalog, orders, stock, customers
  shared/              API client, formatting, accessible controls
server/
  app.js               Express configuration and middleware
  config/              environment validation, database
  models/              User, Product, Category, Order, Payment, etc.
  middleware/          auth, role checks, validation, rate limiting
  routes/              auth, catalog, cart, checkout, admin, delivery
  services/            payments, inventory, delivery, notifications
  jobs/                retries, abandoned carts, scheduled messages
```

The server is currently concentrated in `server/index.js`; split it into these modules incrementally while preserving behavior and running API tests after each extraction.

## Data model

- **User**: normalized unique phone, verified timestamp, name, password hash only if password login remains enabled, addresses, role/permissions, blocked state, consent preferences, loyalty balance, timestamps.
- **Category**: name, slug, parent, image/banner, enabled flag, sort order, SEO metadata.
- **Product**: SKU, name, slug, category, description, images, ingredients/allergens/nutrition, shelf life, veg flag, featured flags, enabled state, SEO metadata.
- **ProductVariant**: product, label/unit (100 g, 250 g, 500 g, 1 kg, 2 kg, or configured quantity), selling price, optional sale price, cost price, stock quantity, low-stock threshold, enabled state. Price and inventory are variant-specific.
- **Cart**: optional user ID, guest cart token, variant quantities, updated/expiry timestamps. Server recalculates all prices.
- **Coupon**: code, discount type/value, eligibility, minimum spend, maximum discount, usage caps, start/end time, enabled state.
- **Order**: public order number, optional user, immutable customer/address and line-item snapshots, item/variant quantities, totals, coupon/tax/delivery, payment and delivery method, current status, status timeline, notes, timestamps.
- **Payment**: order, gateway, gateway order/payment IDs, amount, status, idempotency key, verification/webhook data, refund records. Never store card or UPI credentials.
- **InventoryMovement**: variant, signed quantity, reason, order/reference, actor, timestamp; used for stock adjustments, reservations, release, cancellation, wastage, and audit.
- **DeliveryAssignment**: order, zone/partner/staff, ETA, contact, tracking/waybill, OTP hash, proof metadata, lifecycle.
- **Review**: user/order/product, rating, text, moderation state, verified-purchase flag.
- **SupportTicket**: order/customer, reason, attachments, state, assigned staff, resolution/audit timeline.
- **Staff/Role**: user, named role, explicit permissions, active state. Owner bootstrap is environment-configured; customer signup cannot choose a privileged role.

## REST API surface

All write routes validate input server-side. Admin routes require a valid session and permission; customer data is scoped to the current account. Prices, discounts, delivery, and stock are always recalculated by the server.

- `GET /api/health`, `GET /api/storefront/config`
- `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PATCH /api/auth/me`
- `GET /api/categories`, `GET /api/products`, `GET /api/products/:slug`, `GET /api/search/suggest`
- `GET/POST/PATCH/DELETE /api/cart` (guest token or account)
- `POST /api/checkout/quote`, `POST /api/orders`, `GET /api/orders/:orderNumber`, `GET /api/account/orders`, `POST /api/orders/:orderNumber/cancel`, `POST /api/orders/:orderNumber/reorder`
- `POST /api/payments/create-order`, `POST /api/payments/webhook`, `POST /api/payments/verify`, `POST /api/payments/:paymentId/refund`
- `GET /api/delivery/serviceability`, `POST /api/delivery/quote`, `GET /api/delivery/track/:waybill`
- `GET/POST/PATCH/DELETE /api/admin/products`, `/api/admin/categories`, `/api/admin/coupons`
- `GET/PATCH /api/admin/orders`, `POST /api/admin/orders/:id/assign`, `POST /api/admin/orders/:id/refund`
- `GET/PATCH /api/admin/inventory`, `GET /api/admin/customers`, `GET /api/admin/reports`, `GET/PATCH /api/admin/settings`
- `POST /api/support/tickets`, `GET/PATCH /api/admin/support/tickets`

The implemented API is a subset; endpoint names above are the target contract, not a claim that every route currently exists.

## Customer flows

1. Browse/search/filter catalog; product pages expose verified imagery, variant price/stock, ingredients, allergens, freshness, and real moderated reviews.
2. A signed-out customer who taps Add to Cart is redirected to `/account`; the chosen product, quantity, and variant are restored after login/OTP signup. Cart data currently lives in browser storage. A quote endpoint should recalculate product prices, coupon eligibility, taxes/packaging, delivery zone, and current stock.
3. Checkout can be guest or signed in. Choose saved/new address, validate PIN/zone, slot, instructions, and payment method (Razorpay or COD per the latest brief).
4. Online payments create a server-calculated gateway order, then confirm only through signed webhook/verified signature. COD orders are confirmed according to shop policy. Stock reservation and order creation must be idempotent.
5. Customer sees order timeline, delivery estimate, support options, invoice, and reorder action. Account users see order history and saved addresses.

## Admin/staff flows

1. Owner configures `ADMIN_PHONE`, verifies that phone, and signs in. No public privilege selector exists.
2. Permission-checked staff dashboard shows order, payment, stock, and support queues.
3. Staff advances orders through Placed → Confirmed → Preparing → Ready for Pickup → Out for Delivery → Delivered; cancellation/refund/rejection states require audit entries.
4. Catalog changes create audit/inventory records. Order cancellation follows configured reservation-release/restock policy.

## Delivery lifecycle

PIN/zone check → server delivery quote → assignment (own staff or approved partner) → dispatched/ETA → tracking updates → delivery OTP/proof → delivered. External live GPS and partner assignment are integration-dependent and must not be simulated when APIs are unavailable.

## Implementation phases

1. **Production foundation**: modular server, database-only production mode, environment validation, role/permission middleware, API tests, migrations/seeding, error logging, rate limits, secure sessions.
2. **Catalog and inventory**: real owner-managed products/categories/variants, quantity stock, movement ledger, low-stock rules, image storage, imports/exports.
3. **Commerce core**: server-authoritative cart quote, coupons, delivery/tax totals, checkout, COD policy, Razorpay webhook/idempotency, cancellation/refund records, invoices.
4. **Customer accounts**: OTP login/signup, guest-to-account cart merge, addresses, order history/reorder, wishlist, verified reviews, loyalty consent.
5. **Operations**: order lifecycle, staff roles, assignment, support tickets, audit logs, delivery zones and partner adapter.
6. **Growth and launch**: notification providers, SEO/analytics, policies, accessibility/performance, backups/monitoring, staging and production rollout.

## Launch gates

Before accepting real orders: approved product/price/stock and business content; MongoDB backups; OTP provider; payment merchant KYC and verified webhooks; delivery/pickup policy; applicable tax/FSSAI/legal details; HTTPS domain; privacy/refund/terms; rate limits and monitoring; end-to-end staging payment, COD, cancellation, stock, and refund tests. Provider secrets belong only in the server environment and must never be committed or sent in chat.
