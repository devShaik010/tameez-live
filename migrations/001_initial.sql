CREATE TABLE users (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
 email text NOT NULL UNIQUE CHECK(email=lower(email)), name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, user_id text NOT NULL REFERENCES users(id),
 refresh_token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL, revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE addresses (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, user_id text NOT NULL REFERENCES users(id),
 name text NOT NULL, phone text NOT NULL, line1 text NOT NULL, line2 text NOT NULL DEFAULT '', city text NOT NULL,
 state text NOT NULL, postal_code text NOT NULL, country text NOT NULL DEFAULT 'IN', is_default boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses(user_id);
CREATE UNIQUE INDEX addresses_one_default_idx ON addresses(user_id) WHERE is_default;
CREATE TABLE products (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, slug text NOT NULL UNIQUE, name text NOT NULL, description text NOT NULL,
 category text NOT NULL, sport text NOT NULL, price_paise integer NOT NULL CHECK(price_paise>=0),
 compare_at_paise integer CHECK(compare_at_paise>=0), image text NOT NULL,
 images jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(images)='array'), features jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(features)='array'),
 is_active boolean NOT NULL DEFAULT true, is_featured boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON products(category,is_active);
CREATE TABLE variants (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, product_id text NOT NULL REFERENCES products(id), sku text NOT NULL UNIQUE,
 size text NOT NULL, color text NOT NULL, color_hex text NOT NULL, stock integer NOT NULL DEFAULT 0 CHECK(stock>=0),
 low_stock_threshold integer NOT NULL DEFAULT 5 CHECK(low_stock_threshold>=0), is_active boolean NOT NULL DEFAULT true,
 UNIQUE(product_id,size,color)
);
CREATE TABLE orders (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, order_number text NOT NULL UNIQUE, user_id text NOT NULL REFERENCES users(id),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
 payment_status text NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','paid','refunded')),
 subtotal_paise integer NOT NULL CHECK(subtotal_paise>=0), shipping_paise integer NOT NULL CHECK(shipping_paise>=0),
 total_paise integer NOT NULL CHECK(total_paise>=0 AND total_paise=subtotal_paise+shipping_paise), shipping_address jsonb NOT NULL,
 customer_note text NOT NULL DEFAULT '', tracking_number text NOT NULL DEFAULT '', carrier text NOT NULL DEFAULT '', idempotency_key text,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,idempotency_key)
);
CREATE INDEX orders_user_created_idx ON orders(user_id,created_at DESC);
CREATE INDEX orders_status_created_idx ON orders(status,created_at DESC);
CREATE TABLE order_items (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, order_id text NOT NULL REFERENCES orders(id),
 product_id text REFERENCES products(id), variant_id text REFERENCES variants(id), name text NOT NULL, sku text NOT NULL,
 size text NOT NULL, color text NOT NULL, image text NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
 unit_price_paise integer NOT NULL CHECK(unit_price_paise>=0), total_paise integer NOT NULL CHECK(total_paise>=0 AND total_paise=unit_price_paise*quantity)
);
CREATE INDEX order_items_order_idx ON order_items(order_id);
CREATE INDEX order_items_product_idx ON order_items(product_id);
CREATE INDEX order_items_variant_idx ON order_items(variant_id);
CREATE TABLE order_events (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, order_id text NOT NULL REFERENCES orders(id), status text NOT NULL,
 note text NOT NULL DEFAULT '', actor_id text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_events(order_id,created_at);
CREATE INDEX order_events_actor_idx ON order_events(actor_id);
CREATE TABLE stock_movements (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, variant_id text NOT NULL REFERENCES variants(id), delta integer NOT NULL,
 reason text NOT NULL, reference text NOT NULL DEFAULT '', actor_id text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_movements_variant_idx ON stock_movements(variant_id,created_at DESC);
CREATE INDEX stock_movements_actor_idx ON stock_movements(actor_id);
CREATE TABLE ledger_entries (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, order_id text REFERENCES orders(id), type text NOT NULL CHECK(type IN ('credit','debit')),
 amount_paise integer NOT NULL CHECK(amount_paise>0), category text NOT NULL, note text NOT NULL, actor_id text REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_entries_order_idx ON ledger_entries(order_id);
CREATE INDEX ledger_entries_actor_idx ON ledger_entries(actor_id);
CREATE INDEX ledger_entries_created_idx ON ledger_entries(created_at DESC);
CREATE TABLE audit_logs (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, actor_id text REFERENCES users(id), action text NOT NULL,
 entity_type text NOT NULL, entity_id text NOT NULL, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_actor_idx ON audit_logs(actor_id);
CREATE INDEX audit_logs_created_idx ON audit_logs(created_at DESC);
CREATE TABLE wishlist (
 user_id text NOT NULL REFERENCES users(id), product_id text NOT NULL REFERENCES products(id), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,product_id)
);
CREATE INDEX wishlist_product_idx ON wishlist(product_id);
CREATE TABLE newsletter (email text PRIMARY KEY CHECK(email=lower(email)),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE password_reset_tokens (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, user_id text NOT NULL REFERENCES users(id), token_hash text NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL, used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_user_idx ON password_reset_tokens(user_id);
CREATE TABLE rate_limits (key text PRIMARY KEY,hits integer NOT NULL DEFAULT 1,expires_at timestamptz NOT NULL);
CREATE INDEX rate_limits_expiry_idx ON rate_limits(expires_at);
CREATE TABLE mail_outbox (
 id text PRIMARY KEY DEFAULT gen_random_uuid()::text, recipient text NOT NULL, subject text NOT NULL, body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
);
CREATE TABLE session_refresh_history (
 token_hash text PRIMARY KEY, session_id text NOT NULL REFERENCES sessions(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX session_refresh_history_session_idx ON session_refresh_history(session_id);
