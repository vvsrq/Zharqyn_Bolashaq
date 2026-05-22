-- liquibase formatted sql

-- changeset catalog:5
ALTER TABLE universities ADD COLUMN IF NOT EXISTS name_kz VARCHAR(512);
ALTER TABLE universities ADD COLUMN IF NOT EXISTS name_en VARCHAR(512);
ALTER TABLE universities ADD COLUMN IF NOT EXISTS epvo_id  INTEGER;

ALTER TABLE programs ADD COLUMN IF NOT EXISTS program_name_kz VARCHAR(512);
ALTER TABLE programs ADD COLUMN IF NOT EXISTS program_name_en VARCHAR(512);
ALTER TABLE programs ADD COLUMN IF NOT EXISTS accredited      BOOLEAN NOT NULL DEFAULT FALSE;

-- Widen existing columns that were too narrow for the real EPVO data set.
ALTER TABLE universities ALTER COLUMN name TYPE VARCHAR(512);
ALTER TABLE programs     ALTER COLUMN program_name TYPE VARCHAR(512);
ALTER TABLE programs     ALTER COLUMN languages    TYPE VARCHAR(100);

-- Allow loadData to insert without the legacy single-language columns;
-- v6 backfills them from name_ru/program_name_ru right after the load.
ALTER TABLE universities ALTER COLUMN name DROP NOT NULL;
ALTER TABLE programs     ALTER COLUMN program_name DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_universities_epvo_id ON universities (epvo_id);
