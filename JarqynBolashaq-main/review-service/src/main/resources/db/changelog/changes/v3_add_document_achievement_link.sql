-- liquibase formatted sql

-- changeset review-service:3
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS achievement_id UUID;

CREATE INDEX IF NOT EXISTS idx_documents_achievement_id ON documents (achievement_id);
