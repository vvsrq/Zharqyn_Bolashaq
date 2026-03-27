-- liquibase formatted sql

-- changeset application:1
CREATE TABLE IF NOT EXISTS applications
(
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID         NOT NULL,
    user_email   VARCHAR(255) NOT NULL,
    iin          VARCHAR(12),
    status       VARCHAR(50)  NOT NULL DEFAULT 'DRAFT',
    current_step VARCHAR(50)           DEFAULT 'PERSONAL',
    submitted_at TIMESTAMP,
    comment      TEXT,
    created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON applications (user_id);
CREATE INDEX IF NOT EXISTS idx_applications_iin ON applications (iin);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications (status);

-- changeset application:2
CREATE TABLE IF NOT EXISTS personal_data
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID UNIQUE  NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    first_name     VARCHAR(100),
    last_name      VARCHAR(100),
    patronymic     VARCHAR(100),
    birth_date     DATE,
    gender         VARCHAR(10),
    phone          VARCHAR(20),
    city           VARCHAR(100),
    address        TEXT,
    nationality    VARCHAR(100)
);

-- changeset application:3
CREATE TABLE IF NOT EXISTS education
(
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id      UUID UNIQUE  NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    school_name         VARCHAR(255),
    graduation_year     INTEGER,
    gpa                 NUMERIC(4, 2),
    ent_score           INTEGER,
    ent_certificate_num VARCHAR(100),
    ent_profile         VARCHAR(100)
);

-- changeset application:4
CREATE TABLE IF NOT EXISTS preferences
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID    NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    priority       INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 4),
    region_id      VARCHAR(255),
    university_id  UUID,
    program_id     UUID,
    UNIQUE (application_id, priority)
);
