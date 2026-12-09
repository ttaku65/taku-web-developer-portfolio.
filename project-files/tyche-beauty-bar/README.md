# TYCHE Beauty Bar — booking system starter

This package contains the TYCHE website plus a Node.js backend starter for booking records, Przelewy24 BLIK checkout, payment verification, customer/owner emails and an AI-assisted chat endpoint.

## Important status
The website UI and backend integration scaffold are prepared, but this is **not live until deployed and configured**. No real payment can be taken until the studio has an approved Przelewy24 merchant account and adds its credentials. Never collect a customer's six-digit BLIK code in the website chat or send it to the studio.

## Run locally
1. Install Node.js 20+.
2. Copy `.env.example` to `.env` and fill in the required values.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Required account setup
- Przelewy24 merchant account: set `P24_ENV=sandbox` for testing first; obtain merchant ID, POS ID, CRC and report/API key from the merchant panel.
- Resend: verify the sender domain and add `RESEND_API_KEY`, `FROM_EMAIL`, and `STUDIO_EMAIL`.
- OpenAI: add `OPENAI_API_KEY` to enable conversational answers. Without it, the chat widget uses its built-in FAQ fallback.

## Payment flow
1. Website creates a pending booking through `POST /api/bookings`.
2. Server registers a 30 PLN transaction with Przelewy24 and redirects the client to the secure checkout.
3. Przelewy24 sends a server notification.
4. Server validates the notification and calls `transaction/verify`.
5. Only after successful verification does the booking change to `confirmed` and the customer thank-you email plus studio notification send.

The code uses the documented P24 transaction registration, BLIK channel, notification and verification flow. Test in sandbox before switching to production.

## Before accepting real appointments
- Configure a real calendar/availability source. The existing time buttons are demonstration slots and are not live calendar availability.
- Add a proper admin dashboard to approve, reschedule and cancel appointments.
- Add booking expiry/slot holds and automatic release of unpaid slots.
- Add privacy policy, GDPR notice/consent, data retention and deletion process.
- Confirm all prices, service details, taxes and business details with the studio.
- Deploy behind HTTPS. Keep all API secrets only in server environment variables; never place them in `index.html`.
- Test payment success, cancellation, duplicate notifications, email delivery and refunds end-to-end.

## AI nail inspiration price estimator

The website includes an AI Nail Design Price Estimator. Clients select a nail set or natural overlay, choose a length when relevant, upload one JPG/PNG/WebP inspiration image (up to 6 MB), and request an indicative estimate. The backend sends the image to the OpenAI Responses API and counts visible nail-art details conservatively; the estimate uses the published base prices plus 1 PLN per detected detail. The artist must confirm the final price after reviewing the design and the client's nails.

The estimator requires `OPENAI_API_KEY` on the backend. Do not put this key in the website HTML or GitHub Pages. If the key is not configured, the estimator returns a friendly message asking the client to contact the studio for a manual quote. Images are sent to the configured AI provider for analysis; add a clear privacy notice before public launch and review provider data settings and applicable GDPR obligations.

## Brand assets
The supplied TYCHE Beauty Bar logo is included as `tyche-logo.png` and is used in the website header and footer. Keep this image in the same folder as `index.html` when deploying the static website.
