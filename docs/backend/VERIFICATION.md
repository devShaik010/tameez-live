# Backend and Docker verification

## Confirmed

- ESLint and TypeScript pass.
- Production Next.js image builds successfully without the dynamic filesystem tracing warning.
- Docker Compose application and PostgreSQL 17 services are healthy; migration service exits successfully.
- Application runs as UID 1001, with private environment files and local operator credentials excluded from the build context.
- Real PostgreSQL authentication regression: 39 assertions, covering role restrictions, origin checks, HttpOnly cookies, session revocation, refresh rotation/replay, password changes/reset and throttling.
- Real PostgreSQL commerce regression: 24 groups, including competing last-unit orders, duplicate order keys, different-payload rejection, stock restoration, immutable historical prices, one-time credit/debit records, ownership, cart merge retries and expected-total verification.
- Local-only SMTP regression: acceptance, deferred failure/retry, duplicate avoidance and delivered-body redaction. No external email was sent.
- Customer browser checks passed against the Docker app: actual signup, guest-bag merge, address, quote, unpaid order, stock reservation, tracking, cancellation/restock, account history, fresh-device bag recovery and logout.
- Admin browser checks passed against the Docker app: rendered Chart.js data, product CRUD/archive, variants, stock history, order lifecycle/manual accounting, green +₹ credits/red −₹ debits, customer deactivation, mobile menu focus and logout.
- Platform checks passed against the Docker app: unauthorized/invalid media rejection, optimized WebP upload/serving, access-cookie renewal, 320px account/auth/checkout rendering.
- Restarted the Docker app and confirmed identical uploaded image bytes and a valid database-backed session afterwards. Test-owned image and account were removed.

## Test data

Browser and transaction suites create isolated fixtures and remove their own database records. Existing accounts and sample catalog stock were preserved. Shared local throttle counters used by repeated verification runs were cleared after testing; the production rate-limit implementation was not relaxed. Use an isolated test database/application for repeated CI runs rather than live customer data.

## Deployment boundaries

Payments and Ekart are intentionally deferred. Manual accounting records do not execute transfers or refunds. SMTP credentials and scheduling, HTTPS/domain configuration, support contact details, final legal/commercial policies and tax/invoicing rules need store-owner configuration before public sales. The current sample catalog is not a statement of approved product specifications.
