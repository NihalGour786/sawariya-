# Razorpay setup for Sawariya Kitchen

This project uses Razorpay Standard Checkout. The server calculates prices and creates each Razorpay order; the browser only receives the public Key ID. The server verifies the checkout signature and then fetches the payment from Razorpay before marking an order paid. A signed webhook handles captured or failed payments when the customer closes the page or the browser callback is missed.

## 1. Create and activate the merchant account

1. Create/sign in to the shop's Razorpay merchant account and complete the requested business/KYC details.
2. Add the production website details in the Dashboard and wait for the account to be enabled for the needed payment methods.
3. Start in Test Mode. Generate a test Key ID and Key Secret from the Razorpay Dashboard.
4. Never paste the Key Secret into React, VITE variables, a public repository, or a chat. The root .env file belongs on the server and is already ignored by Git.

Razorpay requires a server-created order for each payment. The order ID returned by the API is passed into Standard Checkout, and captured status is the paid state. See the official [Standard Checkout integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).

## 2. Configure local Test Mode

At the project root, copy .env.example to .env, then set these values from the Razorpay Test Mode API Keys page. Keep the other existing .env settings.

    NODE_ENV=development
    RAZORPAY_KEY_ID=rzp_test_your_key_id
    RAZORPAY_KEY_SECRET=your_test_key_secret
    RAZORPAY_WEBHOOK_SECRET=choose_a_webhook_secret

Restart the API after changing environment variables. The checkout should show online payment enabled and the mode in GET /api/payments/config. The Key ID is public; the secret is never returned. Local development rejects Live keys.

## 3. Configure payment capture and webhook

1. In Razorpay Dashboard, keep automatic capture enabled for test payments. The app confirms an order as paid only after Razorpay reports the payment as captured.
2. Deploy the API to a public HTTPS URL before registering a webhook. Razorpay cannot deliver webhooks to localhost.
3. In Test Mode Dashboard, open Account & Settings → Webhooks, add https://YOUR-API-DOMAIN/api/payments/webhook, and use the exact same secret entered as RAZORPAY_WEBHOOK_SECRET.
4. Subscribe to payment.captured and payment.failed. Save the webhook and restart the API after setting its secret.

The webhook validates X-Razorpay-Signature against the original raw request body and uses Razorpay's event ID to ignore duplicate delivery. Razorpay documents webhooks as asynchronous notifications, and recommends pairing them with immediate API verification for customer-facing confirmation. See [Razorpay Webhooks](https://razorpay.com/docs/webhooks/) and [Validate and Test Webhooks](https://razorpay.com/docs/webhooks/validate-test/).

## Checkout pricing

The server is authoritative for order totals. The current local defaults are a ₹79 delivery fee below ₹200, ₹10 packing fee, and GST_RATE=5. GST is calculated on the discounted item subtotal plus packing and delivery charges. These values are configurable in the root .env. Supported coupon codes are SAWARIYA10, FESTIVE15, and FAMILYBOX; the server validates them independently of the browser.

The 5% GST setting is a restaurant-service assumption for this demo. CBIC lists 5% for restaurant service other than at specified premises, subject to conditions; packaged food items can have different classifications and rates. Confirm the shop's registration and product tax treatment before using this as a real tax invoice. See [CBIC GST rates](https://cbic-gst.gov.in/gst-goods-services-rates.html) and [CGST Act, Section 15 value of supply](https://cbic-gst.gov.in/hindi/CGST-bill-e.html).

## 4. Test the whole checkout

1. Start the app with `npm run dev`, sign in, add an item, and proceed to checkout.
2. Select Pay online. The server recalculates the cart from the catalog, applies the coupon and configured fees/tax, creates the Razorpay order, and opens Standard Checkout.
3. Use Razorpay's current test instruments from its [Test Mode documentation](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/). Never use a real card or UPI account for this step.
4. Confirm a captured test payment produces a receipt and the order appears as Paid. Check payment failure and user cancellation as well.
5. In Dashboard → Webhooks, inspect delivery attempts for both event types. Verify that repeated webhook delivery does not duplicate the order or payment update.
6. Check the Razorpay Dashboard payment record and compare amount, currency, payment ID, and capture status with the receipt.

## 5. Go live

1. Finish website content, policies, support contact, and merchant verification required by Razorpay.
2. Switch to Live Mode, generate a separate Live Key ID/Secret, and put them only in the production server environment. Do not reuse Test keys.
3. Create a separate Live Mode webhook using the production HTTPS endpoint and configured webhook secret; choose payment.captured and payment.failed.
4. Set NODE_ENV=production, production CLIENT_URL, MONGODB_URI, and a strong random AUTH_SECRET. Production must use MongoDB; local development uses OS-local persistence when MongoDB is unavailable.
5. Deploy the server and client. Confirm /api/payments/config reports mode live, complete a small real payment only after approval, verify capture and settlement in the Razorpay Dashboard, then refund it if appropriate.

## Current limits

- Razorpay merchant account approval, KYC, API keys, enabled payment methods, live-domain deployment, and webhook registration must be completed by the shop owner; code cannot create these account credentials.
- Live webhooks need a reachable HTTPS server. The local development server is not a live webhook endpoint.
- Refunds, disputes, settlement reconciliation, and customer email/SMS notifications are not implemented in this storefront yet.
- Never commit .env. If a secret is exposed, rotate it in Razorpay Dashboard and update the server environment.
