CREATE TABLE cart_merge_keys (
 user_id text NOT NULL REFERENCES users(id),
 key text NOT NULL,
 request_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,key)
);
