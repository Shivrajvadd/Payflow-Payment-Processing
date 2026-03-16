CREATE TABLE accounts (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id),
    account_number VARCHAR(50) NOT NULL UNIQUE,
    balance        DECIMAL(19, 4) NOT NULL DEFAULT 0.0000,
    currency       VARCHAR(10) NOT NULL DEFAULT 'USD',
    version        BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_accounts_user_id ON accounts(user_id);
CREATE INDEX idx_accounts_account_number ON accounts(account_number);
