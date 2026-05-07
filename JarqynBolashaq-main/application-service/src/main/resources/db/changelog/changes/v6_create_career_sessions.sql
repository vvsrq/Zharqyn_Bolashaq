-- liquibase formatted sql

-- changeset application:career-sessions-1
CREATE TABLE IF NOT EXISTS career_sessions (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID        NOT NULL,
    source           VARCHAR(20) NOT NULL,
    directions       JSONB       NOT NULL,
    selected         VARCHAR(255),
    motivation_draft TEXT,
    created_at       TIMESTAMP   NOT NULL DEFAULT NOW(),
    expires_at       TIMESTAMP   NOT NULL DEFAULT NOW() + INTERVAL '7 days'
);

CREATE INDEX IF NOT EXISTS idx_career_sessions_user_id ON career_sessions (user_id);
