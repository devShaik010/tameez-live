CREATE TABLE cart_items (
 user_id text NOT NULL REFERENCES users(id),
 product_id text NOT NULL REFERENCES products(id),
 variant_id text NOT NULL REFERENCES variants(id),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,variant_id)
);
CREATE INDEX cart_items_product_idx ON cart_items(product_id);
CREATE INDEX cart_items_variant_idx ON cart_items(variant_id);
