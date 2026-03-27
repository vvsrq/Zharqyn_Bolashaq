-- liquibase formatted sql

-- changeset catalog:3
ALTER TABLE programs ADD COLUMN IF NOT EXISTS ent_profile VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_programs_ent_profile ON programs (ent_profile);
