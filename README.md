# Sawariya Sweets & Namkeen

This repository contains the storefront and API for the Sawariya sweets business. It is **not ready for live customer orders yet**. The current catalog and some homepage content are sample data; payment and SMS services remain disabled until the business configures merchant accounts.

## Run locally

Requirements: Node.js 20.19+ and npm.

```bash
npm install
npm run dev
```

Open the Vite URL printed in the terminal (usually `http://localhost:5173`). The Express API runs at `http://localhost:5000`.

## Production blockers

- Replace the generated catalog in `client/src/products.js` with the shop's approved product names, actual variant prices, stock, photos, ingredients, allergens, freshness, and shelf-life information. Generated ratings and review counts must not be presented as real customer reviews.
- Replace placeholder store address, phone, WhatsApp number, testimonials, promotions, and delivery promises in the storefront with business-approved content.
- Connect MongoDB and configure `AUTH_SECRET`; when MongoDB is unavailable, local development stores users and orders in an OS-local ignored file. Production still requires MongoDB.
- Configure Twilio Verify credentials for signup OTP. For payments, follow [docs/PAYMENTS.md](docs/PAYMENTS.md): start with Razorpay Test Mode credentials, register the signed payment webhook on public HTTPS, complete merchant KYC, then switch to Live credentials only after end-to-end payment verification.
- Configure the production client origin, HTTPS hosting, backups, monitoring, rate limits, privacy/terms/refund policies, and applicable FSSAI/business details before opening the site to customers.
- For production builds, set `VITE_API_URL` to `/api` when the web app and API share a domain, or to the API's HTTPS base URL when hosted separately. The client defaults to same-origin `/api` in production and localhost only during development; see [client/.env.example](client/.env.example).
- Customers must sign in or complete OTP signup before adding a product. A signed-out add-to-cart attempt redirects to `/account`; after successful auth the selected item is restored. The OTP-to-account flow requires Twilio Verify credentials. When MongoDB is unavailable in development, accounts and orders persist in an OS-local ignored file and survive API restarts. Production still requires MongoDB.
- The owner dashboard is available at `/admin`. Set `ADMIN_PHONE` to the shop owner's Indian mobile number. The owner must create that phone's account through the OTP-verified signup flow; signing in with that number grants the server-controlled admin role. There is no public admin-role selector.
- Customers can sign up or sign in with a verified phone OTP, email and password, or Google. For Google, add the same Google OAuth Web client ID as `GOOGLE_CLIENT_ID` in the server `.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env`; restart both processes after changing either value. Google identities are verified by the API, and existing email accounts are not silently linked to Google.
- Admin can create, edit, and delete catalog products and update order statuses. Product/order changes persist only when MongoDB is connected; local memory mode is temporary. A production database starts with an empty managed catalog, so enter the business's approved product data in Admin before opening the shop to customers.
- Delhivery credentials alone do not complete fulfillment. Confirm account onboarding, pickup address, shipment creation/labels, cancellation handling, and real tracking callbacks before promising delivery tracking.
- Authentication, OTP, order, payment, and public tracking endpoints have process-local rate limits. For a multi-instance deployment, replace the in-memory buckets with a shared limiter store and set `TRUST_PROXY_HOPS` to the exact number of trusted reverse proxies (never trust arbitrary forwarded headers).
- The owner must approve and publish privacy, terms, refund/cancellation, allergen, and delivery policies before collecting customer data or accepting live orders. The current sample content and menu are not business-approved.

Never put provider secrets in client-side environment variables or commit a real `.env` file. `.env.example` documents server-side settings only. Customers must sign in before adding an item; cash on delivery and Razorpay are available at checkout when their server configuration is ready.

Useful endpoints: `GET /api/health`, `GET /api/storefront/config`, `GET /api/products`, `POST /api/auth/otp/send`, `POST /api/auth/otp/verify`, `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/payments/create-order`, `POST /api/payments/verify`, `POST /api/payments/webhook`, `GET /api/delivery/serviceability?pin=...`, and `GET /api/delivery/track/:waybill`.
