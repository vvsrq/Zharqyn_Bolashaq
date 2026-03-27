-- liquibase formatted sql

-- changeset review-service:1
CREATE TABLE IF NOT EXISTS review_assignments
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID      NOT NULL UNIQUE REFERENCES applications (id) ON DELETE CASCADE,
    reviewer_id    UUID      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    assigned_by    UUID      NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    assigned_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_assignments_reviewer_id
    ON review_assignments (reviewer_id);

CREATE TABLE IF NOT EXISTS review_assessments
(
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id  UUID         NOT NULL UNIQUE REFERENCES applications (id) ON DELETE CASCADE,
    reviewer_id     UUID         NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    recommendation  VARCHAR(50)  NOT NULL,
    justification   TEXT         NOT NULL,
    ai_override_note TEXT,
    final_status    VARCHAR(50),
    final_comment   TEXT,
    decided_by      UUID REFERENCES users (id) ON DELETE RESTRICT,
    decided_at      TIMESTAMP,
    created_at      TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_assessments_reviewer_id
    ON review_assessments (reviewer_id);

CREATE TABLE IF NOT EXISTS review_scores
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id      UUID         NOT NULL REFERENCES review_assessments (id) ON DELETE CASCADE,
    criterion_code VARCHAR(100) NOT NULL,
    score          INTEGER      NOT NULL,
    note           TEXT,
    CONSTRAINT uk_review_scores_review_criterion UNIQUE (review_id, criterion_code)
);

CREATE INDEX IF NOT EXISTS idx_review_scores_review_id
    ON review_scores (review_id);
