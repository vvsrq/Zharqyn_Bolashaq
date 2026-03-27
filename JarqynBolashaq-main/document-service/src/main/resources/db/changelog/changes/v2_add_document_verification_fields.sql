-- liquibase formatted sql

-- changeset document-service:2
ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50) NOT NULL DEFAULT 'PENDING';

ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS review_comment TEXT;

ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS reviewed_by UUID;

ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_documents_verification_status ON documents (verification_status);
