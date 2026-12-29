# Commerce architecture

```mermaid
flowchart LR
  Customer[Storefront and customer account] --> API[Next.js route handlers]
  Admin[Radix-based admin and Chart.js] --> API
  API --> Auth[JWT and live session authorization]
  API --> Commerce[Commerce services and transactions]
  Auth --> PG[(PostgreSQL 17)]
  Commerce --> PG
  API --> Media[(Persistent media volume)]
  PG --> Outbox[Mail outbox worker]
  Outbox --> SMTP[Configured SMTP transport]
  Commerce -. future .-> Payment[Payment provider]
  Commerce -. future .-> Courier[Ekart adapter]
```

Access JWTs last 15 minutes; refresh credentials are rotated and hashed in PostgreSQL. Authorization reads the current user/session record, so deactivation and revocation take effect before token expiry. Mutating browser endpoints require the configured same origin. The customer cannot choose a role or read another customer's orders, addresses or bag.

Order creation takes server prices, locks inventory in a stable order, checks expected totals and decrements stock in the same transaction as order snapshots, bag deductions, events, audit entries and queued confirmation. A customer-scoped idempotency key makes a retry return the original order. Cancellation and accounting transitions lock the order and apply their stock/ledger effects once.

Money is stored as integer paise. Posted order prices are immutable. Product deactivation preserves past orders and inventory history. Payment state is separate from fulfilment state; marking an external receipt or refund is an accounting action, not a gateway call.

The Docker runner contains the standalone app and optimized public assets. PostgreSQL and uploaded media use independent volumes. Migration and mail jobs use the tools image, while the web runner runs without development tooling as a non-root user.
