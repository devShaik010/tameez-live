# Tameez Live

Next.js 16 / React 19 / TypeScript storefront and commerce backend, with PostgreSQL 17, JWT sessions, a component-based Radix/shadcn-style administration interface, and Chart.js reporting.

## Running on this computer

- Store: http://localhost:3000
- Sign in: http://localhost:3000/login
- Administration: http://localhost:3000/admin
- Local administrator credentials: `.local/admin-access.txt` (private, excluded from Git and Docker builds).

Use **localhost**, matching `APP_URL`, for browser sessions and authenticated mutations. The local `.env` contains generated database and JWT secrets. No default password is embedded in the code.

## Docker setup on a new machine

1. Copy `.env.example` to `.env`. Set unique `POSTGRES_PASSWORD`, `JWT_SECRET` (at least 32 characters) and `DATABASE_URL`. Set a matching `APP_URL`. The sample is configured for local HTTP only; use HTTPS and secure cookies for public deployments.
2. Run `docker compose up --build -d`.
3. For the optional sample catalog: `docker compose run --rm -e ALLOW_SAMPLE_SEED=true migrate npm run db:seed`.
4. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (at least 16 characters) and optional `ADMIN_NAME`, then run `docker compose run --rm migrate npm run db:admin`. Bootstrap refuses to modify or promote an existing account.
5. Remove bootstrap password environment values after creating the administrator. Sign in and change the initial password.

The application image uses a standalone Next.js build and runs as a non-root user. PostgreSQL and product uploads have separate persistent Docker volumes. A migration service runs before the app starts; health checks verify PostgreSQL and application connectivity. `docker compose down` preserves data. Do not remove volumes unless deliberately discarding the database and media.

## Local development

```sh
npm install
# Start PostgreSQL in Docker; .env must be configured first.
docker compose up postgres -d
npm run db:migrate
npm run db:seed
npm run db:admin # once, when creating an administrator
npm run dev
```

Do not run a host development server and the Docker app on the same port. `APP_PORT` changes the container's published port; `APP_URL` must match the browser origin. Host scripts use the `.env` `DATABASE_URL` (default local database port 5433); containers use the internal PostgreSQL host automatically.

## Implemented

**Customers:** signup, sign in, rotating JWT sessions in HttpOnly cookies, logout/revocation, profile/password changes, password reset, saved addresses, account bag and wishlist across devices, server-validated checkout, order history, owner-only tracking, and eligible order cancellation.

**Commerce:** database-backed product/variant listings, SKU and size/colour availability, integer-paise prices, authoritative checkout quotes, expected-total verification, atomic stock reservation, idempotent order creation, retry-safe guest-cart merge, immutable order snapshots, fulfilment transitions, tracking events, and one-time cancellation restocking.

**Administration:** real dashboard metrics/charts, create/edit/archive products, optimized image uploads, variants, inventory adjustment history, low-stock management, orders and tracking, manual payment/refund accounting, customer deactivation, credit/debit ledger entries, pagination/filtering and audit logs. Credits display green `+₹`; debits display red `−₹`.

**Mail:** password-reset and order notifications are queued transactionally. Optional SMTP worker sends configured messages with retries. Configure `SMTP_*` and schedule `npm run mail:deliver`; nothing is sent externally without a configured transport and a worker invocation. An operator-only `npm run db:outbox -- customer@email` command supports local reset testing. The public API never returns reset tokens.

## Payment and delivery boundaries

Payment gateway and Ekart integration are intentionally not connected. Checkout creates an **unpaid** order. Administrators can record an externally received payment or refund; these actions change accounting records and do not move money. Tracking numbers/carriers are entered manually. Shipping prices are configured with `SHIPPING_PAISE` and `FREE_SHIPPING_THRESHOLD_PAISE`.

Sample products, specifications and prices require brand approval. Store support contact details, commercial returns policy, legal privacy terms and tax/invoicing rules must be supplied before public sales. No external payment, courier or email account credentials have been fabricated.

## Verification

```sh
npm run check          # ESLint, TypeScript, production build
npm run check:backend  # actual PostgreSQL auth, commerce/concurrency, local SMTP tests
npm run smoke          # customer, admin and platform browser checks; app must be running
```

Browser tests use isolated fixtures and clean up their own data. They require Playwright Chromium: `npx playwright install chromium`. They use `http://localhost:3000` by default. Set `STOREFRONT_URL` / `ADMIN_TEST_URL` for another matching origin, with `APP_URL` configured on the server too. They read local admin credentials from environment; never run fixtures against live customer data.

## Deployment settings

Use a reverse proxy with TLS, set `APP_URL=https://your-domain`, `COOKIE_SECURE=true` and `ALLOW_INSECURE_LOCAL_HTTP=false`. Trust forwarded client IPs only behind a proxy that replaces them (`TRUST_PROXY=true`); otherwise rate limits deliberately share a direct-connection bucket. Supply a restricted PostgreSQL application role/managed database connection for a public deployment, configure SMTP and a scheduled outbox worker, and back up both database and media volumes. Application logs/errors avoid returning internal database details.

See [infrastructure](docs/backend/INFRASTRUCTURE.md), [commerce invariants](docs/backend/COMMERCE.md), and [API/schema contract](docs/backend/CONTRACT.md). UI reference and verification captures live under `docs/research/`.
