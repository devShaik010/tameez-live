# Customer application verification

The customer-only refactor was checked against the production Next.js build with a local PostgreSQL 17 database. Test fixtures were removed by each suite.

- `npm run check`: ESLint, TypeScript, Arabic message coverage and production build pass. The generated route list contains no `/admin` or `/api/admin/*` routes.
- `npm run check:backend`: 38 authentication assertions, 20 commerce assertion groups and local SMTP outbox checks pass. Commerce checks cover order ownership for legacy administrator accounts, concurrent checkout, idempotency, cancellation eligibility and one-time restocking.
- Customer browser journey: signup, bag merge, saved address, quote, unpaid checkout, tracking, cancellation, order history, fresh-device bag recovery and logout pass without browser exceptions.
- Platform browser checks: all seven former admin pages and all 15 former API methods return 404, both anonymously and with a legacy administrator session. Session renewal restores the customer account, which contains no admin navigation. Account, authentication and checkout pages fit a 320px viewport.
- `npm run check:localization`: 87 Arabic/English customer page and layout checks pass without browser exceptions.

Browser checks target the local production build on port 3001, independently of the existing Docker app. They write captures under `output/`. No production deployment or Docker image rebuild is implied by these checks.

Existing SQL migrations, historical orders, stock movements, audit and ledger records remain intact. Existing product media remain readable; this application no longer uploads or manages media.

Payment gateway and automatic courier booking remain unconnected. Catalog management, fulfilment, payment confirmation, refunds and reporting belong to the separate operations application. SMTP transport/scheduling and final store policies still require store configuration before public sales.
