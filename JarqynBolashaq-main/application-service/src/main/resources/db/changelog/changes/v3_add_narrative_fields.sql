ALTER TABLE applications
    ADD COLUMN IF NOT EXISTS essay TEXT,
    ADD COLUMN IF NOT EXISTS motivation_letter TEXT;
