# GENZ RIDE API — Customer foundation

This is the first production-oriented backend foundation for the GENZ RIDE customer app. It is **not yet a complete ride-hailing operation**: there is no driver dispatch, driver app, live driver location, payment collection, refunds, SOS call centre, or admin console in this phase.

## Runtime
- Node.js 20+
- Express 5
- PostgreSQL
- Firebase Authentication (the customer signs in with Firebase; the API verifies Firebase ID tokens)
- OpenStreetMap is the planned map provider. Display proper OSM attribution and follow each provider's usage policy.

## Configure
1. Create a managed PostgreSQL database (Supabase or Neon are options). Keep its connection string private.
2. Run `backend/migrations/001_initial.sql` once against that database.
3. Create a Firebase project and enable the intended sign-in providers.
4. Create a Firebase Admin service account. Store its JSON contents in the hosting provider's secret environment variable `FIREBASE_SERVICE_ACCOUNT_JSON`. Never commit the JSON file.
5. Copy `.env.example` to `.env` locally and fill in secrets. Do not commit `.env`.
6. Install and start:
   ```sh
   npm install
   npm run check
   npm test
   npm start
   ```
7. Set `FRONTEND_ORIGIN` to the exact deployed customer-app origin(s), comma-separated. Set `PAID_RIDES_ENABLED=false` until all licences, vehicle permits, insurance, payment-provider onboarding, and operational safeguards have been verified.

## API
- `GET /api/health` — readiness and dependency status; returns 503 until database and Firebase are configured.
- `GET /api/config` — public app capabilities and feature flags.
- `POST /api/fares/estimate` — public indicative estimate; not a road-route quote.
- `POST /api/bookings` — authenticated booking request; requires Firebase Bearer token and a UUID `idempotencyKey`.
- `GET /api/bookings/mine` — authenticated customer's latest 50 bookings.
- `GET /api/bookings/:id` — authenticated customer's own booking only.

Booking creation validates coordinates and vehicle type on the server, calculates an indicative estimate on the server, writes a booking and audit event in one database transaction, and uses an idempotency key to prevent duplicate submissions. The current distance estimate uses a straight-line distance multiplier; it is **not a road-route fare quote**. Replace it with an approved route/fare engine before charging customers.

## Not enabled yet
- Driver matching and driver acceptance
- Real-time driver GPS tracking
- Driver pickup/drop OTP lifecycle
- Payment gateway, refunds, settlement and payout ledger
- Emergency response/SOS operations
- Service-zone polygon validation and dispatch capacity
- Customer privacy/retention workflows and support operations
- Production observability, backups, load testing and security review

Do not use this API for public paid rides until those systems and the required regulatory approvals are in place.
