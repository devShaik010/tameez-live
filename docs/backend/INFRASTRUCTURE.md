# PostgreSQL and authentication operations

Use Node 24 and Docker Compose. Copy `.env.example` to `.env`, generate independent high-entropy POSTGRES_PASSWORD and JWT_SECRET values (`openssl rand -hex 32`), and set DATABASE_URL to the host connection (`localhost:5433` by default). Values are not embedded in code. JWT_SECRET must contain at least 32 characters. The application requires DATABASE_URL; reset delivery requires APP_URL. Never commit `.env`.

## Host development

1. `docker compose up -d postgres`
2. `npm run db:migrate`
3. `npm run db:seed` (sample catalog only; 10 units per NEW variant)
4. Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of 16–72 UTF-8 bytes; `npm run db:admin`.
5. Remove ADMIN_PASSWORD after bootstrap. `npm run dev`.

The bootstrap command only creates a new admin. It refuses to overwrite any account or promote an existing customer. No default password or public role promotion exists. Public signup uses 12–72 UTF-8-byte passwords with bcrypt cost 12 and can create customers only.

## Container deployment

The multistage Dockerfile has dependencies, migration, builder and non-root standalone runner stages. `docker compose up --build -d` starts a persistent PostgreSQL 17 instance, applies migrations as a one-shot dependency, then starts the app. Migrations are serialized with a PostgreSQL advisory lock and a schema_migrations table. A failed migration rolls back, prevents startup and leaves existing data intact. PostgreSQL is exposed only on loopback for local tools; do not expose it publicly.

`docker compose run --rm -e ALLOW_SAMPLE_SEED=true migrate npm run db:seed` seeds sample data explicitly. The migration image is an operational development-dependency image; the app runner contains only Next standalone output. `docker compose run --rm migrate npm run db:admin` bootstraps from explicitly set env credentials. Do not run `docker compose down -v` unless you intend to destroy the database.

Compose overrides DATABASE_URL to the internal postgres host. POSTGRES_PASSWORD should be a URI-safe generated hexadecimal value. Changing POSTGRES_PASSWORD in an existing initialized volume does not rotate the actual database password; perform an explicit PostgreSQL password rotation and update connections together.

For real HTTPS production set APP_URL to the canonical HTTPS origin, COOKIE_SECURE=true, and ALLOW_INSECURE_LOCAL_HTTP=false. The explicit local Docker HTTP exception is COOKIE_SECURE=false and ALLOW_INSECURE_LOCAL_HTTP=true. Never use that exception over a public HTTP deployment. JWT_SECRET must be stable across replicas. Changing it invalidates access tokens; existing refresh sessions remain valid unless revoked in the database.

Set TRUST_PROXY=true only behind a trusted proxy that REPLACES all incoming X-Forwarded-For values. With no trusted network identity all direct requests share a conservative IP rate-limit bucket, with separate account buckets for login/reset. Public self-host deployments should configure their actual reverse proxy before launch.

## Authentication and reset delivery

Access JWTs are HS256, issuer/audience constrained, and expire after 15 minutes. Refresh tokens use 256-bit random secrets and 30-day sessions. The database stores SHA-256 hashes rather than refresh/reset secrets. HTTP-only, SameSite=Lax cookies hold credentials. Each protected request checks the live session, active user and current role; deactivation/revocation takes effect immediately even with a valid JWT. Refresh rotates under a row lock; reuse of a previously consumed refresh token revokes that session. Concurrent reuse from independent browser tabs therefore requires a new sign-in.

Every mutation requires a matching Origin header. HTTP API clients must send `Origin: <APP_URL>`. Origin protects cookie-authenticated writes; API responses never return credentials or reset links. Authentication/reset/signup/newsletter rate limiting is database backed and atomic across replicas.

Forgot-password always returns a generic result. It creates a single-use, 30-minute token and writes a reset message into the **operator-only database mail outbox**. The default delivery adapter is this local outbox. Optional SMTP delivery is available through the trusted `npm run mail:deliver` worker after SMTP_HOST, SMTP_PORT, SMTP_FROM and (if required) SMTP_USER/SMTP_PASSWORD are configured. `npm run db:outbox -- person@example.com` reads that recipient's unexpired reset message from trusted CLI access. In a production environment the operator must additionally opt in with ALLOW_PRODUCTION_OUTBOX=true. Never expose this CLI or database table via a public/admin API. For public self-service reset, configure the SMTP worker and schedule it repeatedly (for example once per minute). SMTP uses TLS with certificate verification; plain SMTP is allowed only for explicitly configured localhost development. Each run processes at most 25 messages; row locks with SKIP LOCKED coordinate workers, failures retry after five minutes up to five attempts before token expiry, and only successful SMTP acceptance marks delivered. The worker clears delivered reset URLs from the outbox body. SMTP acceptance is not a guarantee of inbox delivery. A crash after SMTP accepts and before the database commits may cause a duplicate email; the token remains single-use. `npm run mail:deliver -- --id <message-uuid>` restricts a trusted operator invocation to one message. Logs contain counts and sanitized failure codes only, never passwords or reset URLs. Used and superseded reset messages are removed; the CLI also removes expired messages. API responses never expose token, URL, existence or mail body.

Password reset consumes the token under locks, updates the password and revokes all sessions. Password change verifies the current password, revokes existing sessions/reset tokens, and issues a new session in the current browser. Login issuance rechecks the password hash while holding the user lock so a concurrent password reset cannot issue a session based on stale credentials.

## Data ownership and recovery

Prices are integer paise. Foreign keys, nonnegative money/stock constraints, per-user order idempotency keys and unique variant SKUs are database enforced. Initial sample seed is idempotent and never overwrites edits or replenishes stock. It also records opening inventory movements. Products and users are deactivated rather than removed. Historical order item prices remain snapshots. Back up the PostgreSQL volume with standard pg_dump/restore tools and test restoring backups before launch.

`GET /api/health` reports only a database connectivity status and returns HTTP 503 during DB failures. No connection strings or secrets are returned. Keep migration/admin/outbox access restricted to trusted operators.
