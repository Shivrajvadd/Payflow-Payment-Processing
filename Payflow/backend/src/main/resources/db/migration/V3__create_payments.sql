CREATE TABLE payments (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_account_id    UUID NOT NULL REFERENCES accounts(id),
    receiver_account_id  UUID NOT NULL REFERENCES accounts(id),
    amount               DECIMAL(19, 4) NOT NULL,
    currency             VARCHAR(10) NOT NULL DEFAULT 'USD',
    status               VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    idempotency_key      VARCHAR(255) NOT NULL UNIQUE,
    failure_reason       TEXT,
    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_sender ON payments(sender_account_id);
CREATE INDEX idx_payments_receiver ON payments(receiver_account_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_idempotency_key ON payments(idempotency_key);
