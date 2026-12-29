ALTER TABLE mail_outbox ADD COLUMN delivered_at timestamptz;
ALTER TABLE mail_outbox ADD COLUMN attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0);
ALTER TABLE mail_outbox ADD COLUMN next_attempt_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE mail_outbox ADD COLUMN last_error_code text;
CREATE INDEX mail_outbox_pending_idx ON mail_outbox(next_attempt_at,created_at) WHERE delivered_at IS NULL;
