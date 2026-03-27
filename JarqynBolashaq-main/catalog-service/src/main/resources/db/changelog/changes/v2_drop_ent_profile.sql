-- liquibase formatted sql

-- changeset catalog:2
DROP INDEX IF EXISTS idx_programs_ent_profile;
ALTER TABLE programs DROP COLUMN IF EXISTS ent_profile;
