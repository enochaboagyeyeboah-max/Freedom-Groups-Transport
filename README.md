# Freedom Groups Transports 🚌

**Smart Booking. Secure Checkout. Easier Journeys.**

Freedom Groups Transports is a web-based bus booking and digital ticketing experience for passengers travelling from **Oldsite Shuttle Terminal in Cape Coast to Nsawam Station**. It gives passengers a convenient way to enter their journey details, proceed to checkout, and view a digital boarding ticket.

## Features

- **Online booking form** — collect passenger contact details, pickup and destination, and luggage information.
- **Paystack checkout interface** — supports Paystack Inline checkout using a public key configured in the app.
- **Digital boarding tickets** — generate a ticket number and a unique passenger/booking code, with QR-code ticket presentation.
- **Ticket lookup** — search locally saved bookings by passenger name, phone number, or ticket number.
- **Passenger feedback** — submit an inquiry or feedback and use WhatsApp contact support.
- **Admin settings interface** — access available administrative tools for gateway settings and ticket presentation.
- **Responsive UI** — built with React and Tailwind CSS for a clean, mobile-friendly experience.

## Built With

- React
- TypeScript
- Vite
- Tailwind CSS
- Lucide React
- `qrcode.react`
- Paystack Inline JavaScript SDK
- Express backend for payment verification and Hubtel SMS
- `qrcode` for private, server-generated ticket QR codes

## Run Locally

### Requirements

- Node.js (a current LTS release is recommended)
- npm

### Install and start

```bash
npm install
npm run dev
```

Vite prints a local URL in the terminal when the development server starts.

### Create a production build

```bash
npm run build
npm run preview
```

## Deployment

This repository is configured for GitHub Pages deployment through GitHub Actions. Pushing changes to the `main` branch triggers a production build and publishes the generated `dist` directory.

Once the workflow succeeds and GitHub Pages is enabled for the repository, the site should be available at:

https://enochaboagyeyeboah-max.github.io/Freedom-Groups-Transport/

Check the **Actions** tab for build/deployment status. If the first deployment is blocked, open **Settings → Pages** and set the build and deployment source to **GitHub Actions**.

## Secure payments and SMS backend

The repository includes an Express API (`server.js`) and `render.yaml` deployment blueprint. GitHub Pages only hosts the frontend; the API must be deployed separately (the blueprint targets Render). Set the backend environment variables from `.env.example` in the hosting dashboard. Never put secret keys in frontend code or commit them to GitHub.

Required backend values:

- `PAYSTACK_SECRET_KEY` — Paystack secret key (`sk_live_...` for live payments, or the test secret for test-mode testing).
- `HUBTEL_SMS_CLIENT_ID` and `HUBTEL_SMS_CLIENT_SECRET` — Hubtel SMS API credentials.
- `HUBTEL_SMS_SENDER_ID` — Hubtel-approved sender ID, at most 11 characters (the default `FREEDOMGRP` must be approved by Hubtel).
- `TICKET_SIGNING_SECRET` — long, random secret used to protect ticket links.
- `PUBLIC_API_URL` — public URL of the deployed API.
- `SITE_ORIGIN` — allowed frontend origin.
- `DATA_DIR` — persistent storage directory. The Render blueprint uses a persistent disk, which may require a paid plan.

After deploying the backend, make sure `/health` responds successfully and the backend has all credentials. The frontend calls the API at `https://freedom-groups-transport-api.onrender.com`; if the deployed API uses a different address, update the fallback in `src/components/PaystackModal.tsx` and commit/redeploy the frontend. Hubtel's successful API response means the message was accepted for onward delivery, not guaranteed delivered. Test first with Paystack test credentials and a Hubtel test setup before using live credentials.

## Important Notes

- **Browser-local data:** Booking records, feedback, and settings are stored in the browser's local storage. They are not shared between devices or browsers and can be lost if browser data is cleared. A production service should use a secure backend and database for persistent, shared records.
- **Payment verification:** The frontend uses the Paystack Inline callback to continue the booking flow. A production system should verify every transaction on a trusted server using Paystack's transaction verification API before issuing a confirmed ticket. Never put a Paystack secret key in frontend code.
- **SMS:** The interface displays a ticket/SMS confirmation message, but an SMS provider and server-side delivery integration should be configured and tested before promising actual SMS delivery.
- **Admin access:** Review the current admin access mechanism before using real passenger data. A client-side PIN is not a substitute for server-side authentication and authorization.
- **Testing:** Test checkout in Paystack's test mode, ticket generation, ticket lookup, and mobile layouts before using the site for live passenger bookings.

## Project Goal

To make intercity transport booking more convenient through a simple digital booking flow, electronic tickets, and clear passenger communication.

---

**Freedom Groups Transports — Your Journey, Made Easier.**
