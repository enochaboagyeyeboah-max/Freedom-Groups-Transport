# Freedom Groups Transport API

This backend is being prepared on a separate branch from the live frontend so the existing GitHub Pages website remains unchanged.

## Included

- Server-side Paystack transaction initialization and verification; browser callbacks are not trusted as proof of payment.
- PostgreSQL-backed booking records shared across devices.
- Ticket number and unique code only after Paystack confirms the expected successful payment.
- Arkesel SMS after verified payment.
- Admin bookings endpoint protected by a bearer token and an authenticated SMS resend endpoint.
- Health check at /health.

## Fare calculation

Defaults are GHS 150 per standard seat and GHS 5 per luggage item (two luggage items add GHS 10). Configure STANDARD_SEAT_PRICE_GHS and LUGGAGE_PRICE_PER_BAG_GHS after confirming the website's full fare rules.

## Environment variables

Set values in the hosting provider's private environment settings, never in GitHub or browser code.

- DATABASE_URL: PostgreSQL connection string.
- PAYSTACK_SECRET_KEY: secret key from Paystack.
- ARKESEL_API_KEY: fresh active Arkesel API key. Rotate the key previously shared in chat.
- ARKESEL_SENDER_ID: approved sender NAME that passengers should see. If 61446 is only a registration/reference number, do not use it as the sender name; confirm the approved name with Arkesel.
- ADMIN_API_TOKEN: long random secret.
- SITE_ORIGIN: frontend website origin.
- ALLOWED_ORIGINS: comma-separated allowed browser origins.
- Optional: STANDARD_SEAT_PRICE_GHS (150), LUGGAGE_PRICE_PER_BAG_GHS (5), PAYSTACK_CALLBACK_URL, DATABASE_SSL (false only for a trusted local database).

## Endpoints

- GET /health
- POST /api/payments/initialize with name, phone, email, pickup, destination, luggages and optional seatTier.
- POST /api/payments/verify with JSON { "reference": "..." }.
- GET /api/admin/bookings with Authorization: Bearer ADMIN_API_TOKEN.
- POST /api/admin/bookings/:reference/resend-ticket with the same admin authorization.

## Local run

Use Node.js 20 or newer and PostgreSQL. Run npm install, configure environment variables, then npm start.

## Important: not live yet

The existing frontend has not yet been modified to call this API. Until the frontend integration is implemented and tested, the public website still uses its existing browser-side booking flow, and this API alone will not make bookings appear across devices.

Use durable PostgreSQL for real passenger bookings. Render's free database has limits and should not be treated as permanent production storage. Review current Render costs before creating paid resources.

Do not enable live payments until frontend integration is complete, Paystack credentials are confirmed, the approved Arkesel sender name is known, and end-to-end tests pass.
