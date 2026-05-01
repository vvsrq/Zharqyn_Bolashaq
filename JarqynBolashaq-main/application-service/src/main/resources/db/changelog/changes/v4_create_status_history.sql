-- liquibase formatted sql

-- changeset application:status-history-1
CREATE TABLE IF NOT EXISTS application_status_history
(
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id  UUID         NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    event_type      VARCHAR(50)  NOT NULL,
    from_status     VARCHAR(50),
    to_status       VARCHAR(50),
    actor_id        UUID,
    actor_role      VARCHAR(20),
    comment         TEXT,
    payload         JSONB,
    event_id        UUID         NOT NULL,
    occurred_at     TIMESTAMP    NOT NULL,
    created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_history_event_id UNIQUE (event_id)
);

CREATE INDEX IF NOT EXISTS idx_history_application_id
    ON application_status_history (application_id);

CREATE INDEX IF NOT EXISTS idx_history_occurred_at
    ON application_status_history (occurred_at DESC);
