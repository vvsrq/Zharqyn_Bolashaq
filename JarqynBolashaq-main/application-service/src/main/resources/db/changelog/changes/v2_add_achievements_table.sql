-- liquibase formatted sql

-- changeset application:5
CREATE TABLE IF NOT EXISTS achievements
(
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id    UUID         NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    sort_order        INTEGER      NOT NULL,
    category          VARCHAR(50)  NOT NULL,
    title             VARCHAR(255) NOT NULL,
    organizer         VARCHAR(255),
    subject_area      VARCHAR(100),
    achievement_level VARCHAR(50),
    result            VARCHAR(50),
    achievement_year  INTEGER      NOT NULL,
    description       TEXT,
    CONSTRAINT uk_achievements_application_sort_order UNIQUE (application_id, sort_order)
);

CREATE INDEX IF NOT EXISTS idx_achievements_application_id ON achievements (application_id);
