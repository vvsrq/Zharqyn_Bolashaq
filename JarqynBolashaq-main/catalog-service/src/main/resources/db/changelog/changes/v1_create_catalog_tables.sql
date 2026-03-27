-- liquibase formatted sql

-- changeset catalog:1
CREATE TABLE IF NOT EXISTS universities
(
    id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name   VARCHAR(255) NOT NULL,
    city   VARCHAR(100) NOT NULL,
    region VARCHAR(100) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_universities_region ON universities (region);

CREATE TABLE IF NOT EXISTS programs
(
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    university_id UUID         NOT NULL REFERENCES universities (id) ON DELETE CASCADE,
    program_code  VARCHAR(20)  NOT NULL,
    program_name  VARCHAR(255) NOT NULL,
    degree        VARCHAR(50)  NOT NULL,
    duration      VARCHAR(20)  NOT NULL,
    languages     VARCHAR(50)  NOT NULL DEFAULT '',
    grant_count   INTEGER,
    passing_score INTEGER,
    ent_profile   VARCHAR(100)
);

CREATE INDEX IF NOT EXISTS idx_programs_university_id ON programs (university_id);
CREATE INDEX IF NOT EXISTS idx_programs_ent_profile ON programs (ent_profile);
CREATE INDEX IF NOT EXISTS idx_programs_passing_score ON programs (passing_score);
