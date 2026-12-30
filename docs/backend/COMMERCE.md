# Commerce implementation

`src/server/commerce.ts` implements the shared business rules. Thin route handlers in `src/app/api` enforce session ownership, strict Zod request schemas and same-origin mutations through the shared HTTP/auth modules. Product and order DTOs follow `CONTRACT.md`; monetary values are integer paise.

## Orders and inventory

- Creation uses one PostgreSQL transaction. It locks the active customer, takes a transaction advisory lock scoped to user + idempotency key, locks products in stable ID order and variants in stable ID order, validates stock, and calculates prices from database rows.
- Item/address/price snapshots are saved with the order. Changes to products do not rewrite those snapshots. Duplicate line items are consolidated; each variant is limited to 20 units.
- Identical idempotent retries return the original order. A request hash in its creation audit record rejects reuse of the key for a different payload. The order key is also unique per user at the database level.
- Stock reservations, inventory history, initial order event, cart deduction and audit entry commit together. The cart loses only purchased quantities and retains any remainder.
- Customer cancellation is restricted to owned pending/confirmed orders. The order row lock serializes retries and stock is restored exactly once.
- Customer endpoints cannot change fulfilment, payment or tracking details. Cancellation is terminal.

## Quotes and cart

`POST /api/orders/quote` accepts the order body without `idempotencyKey` and returns authoritative item prices and `{subtotalPaise,shippingPaise,totalPaise,shippingAddress,items}`. It validates availability without reserving stock. Creation always validates again.

Shipping is controlled by `SHIPPING_PAISE` (defaults to 0) and `FREE_SHIPPING_THRESHOLD_PAISE` (defaults to 0, disabling the threshold). These values must be nonnegative safe integers. Backend configuration must be finalized before accepting real orders.

Authenticated cart endpoints:

- `GET /api/cart` → `{items:[{id,size,color,quantity}]}`, where `id` is the product ID.
- `PUT /api/cart` with the same object replaces the customer’s cart atomically.
- `POST /api/cart/merge` adds guest quantities, capped at 20 per variant. Clients should call this once per deliberate guest-to-account merge; it is an additive operation.

Cart writes validate active products and variants. Low stock does not prevent saving a cart; checkout performs authoritative validation. Cart ownership comes exclusively from the session. `GET /api/products?ids=id1,id2&pageSize=100` supports hydration of up to 100 product IDs.

## Application boundary

This application exposes customer APIs only. Product reads always exclude inactive products and variants. Order reads, listings and cancellation always enforce ownership, including sessions belonging to legacy administrator accounts. Management services and `/api/admin/*` routes have been removed. Existing migrations, roles, ledger records and audit history are preserved for compatibility with existing data and the separate operations application.

## Verification

`npx tsx scripts/check-commerce.ts` runs against the configured PostgreSQL database using isolated fixtures and removes those fixtures afterward. Its assertion groups cover concurrent last-unit orders, simultaneous same-key retries, different-payload conflicts, stock and cart correctness, ownership for customer and legacy administrator sessions, duplicate cancellation, cancellation eligibility, historical price immutability, address patch defaults and active-only product reads. API authentication and browser checks are separate suites.
