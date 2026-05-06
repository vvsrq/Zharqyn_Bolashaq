-- liquibase formatted sql

-- changeset review-service:4-criterion-check
ALTER TABLE review_scores
    DROP CONSTRAINT IF EXISTS chk_criterion_code;

DELETE FROM review_scores
 WHERE criterion_code NOT IN ('ENT_SCORE', 'GPA', 'ACHIEVEMENTS', 'MOTIVATION', 'SOCIAL_STATUS');

ALTER TABLE review_scores
    ADD CONSTRAINT chk_criterion_code
    CHECK (criterion_code IN ('ENT_SCORE', 'GPA', 'ACHIEVEMENTS', 'MOTIVATION', 'SOCIAL_STATUS'));

-- changeset review-service:4-assessment-totals
ALTER TABLE review_assessments
    ADD COLUMN IF NOT EXISTS total_score INTEGER,
    ADD COLUMN IF NOT EXISTS ai_score    INTEGER;

-- changeset review-service:4-assignment-ai-event
ALTER TABLE review_assignments
    ADD COLUMN IF NOT EXISTS ai_event_published_at TIMESTAMP;
