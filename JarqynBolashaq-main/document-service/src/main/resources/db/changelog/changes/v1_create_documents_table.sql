-- liquibase formatted sql

-- changeset document-service:1
CREATE TABLE IF NOT EXISTS documents
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID          NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
    type           VARCHAR(50)   NOT NULL,
    file_name      VARCHAR(255)  NOT NULL,
    url            VARCHAR(1000) NOT NULL,
    uploaded_at    TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_application_id ON documents (application_id);
