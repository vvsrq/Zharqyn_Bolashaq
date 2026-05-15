-- liquibase formatted sql

-- changeset review-service:5-ai-analysis-snapshot
CREATE TABLE IF NOT EXISTS review_ai_snapshots (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id  UUID         NOT NULL UNIQUE,
    status          VARCHAR(50)  NOT NULL,
    ai_score        INTEGER,
    tier            VARCHAR(20),
    model_version   VARCHAR(100),
    generated_at    TIMESTAMP WITH TIME ZONE,
    fetched_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    payload         TEXT,
    error_message   TEXT
);

CREATE INDEX IF NOT EXISTS idx_review_ai_snapshots_app
    ON review_ai_snapshots (application_id);
