-- liquibase formatted sql

-- changeset monitoring-service:1
CREATE TABLE IF NOT EXISTS monitoring_recipients
(
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id            UUID           NOT NULL UNIQUE REFERENCES applications (id) ON DELETE CASCADE,
    recipient_user_id         UUID           NOT NULL,
    user_email                VARCHAR(255),
    applicant_name            VARCHAR(255),
    iin                       VARCHAR(12),
    institution_name          VARCHAR(255)   NOT NULL,
    specialization            VARCHAR(255)   NOT NULL,
    grant_period_label        VARCHAR(100)   NOT NULL,
    grant_start_date          DATE,
    grant_end_date            DATE,
    minimum_gpa               NUMERIC(4, 2)  NOT NULL DEFAULT 3.00,
    status                    VARCHAR(50)    NOT NULL DEFAULT 'ACTIVE',
    current_compliance_status VARCHAR(50)    NOT NULL DEFAULT 'ON_TRACK',
    latest_period_label       VARCHAR(100),
    latest_recorded_gpa       NUMERIC(4, 2),
    notes                     TEXT,
    activated_by              UUID           NOT NULL,
    activated_at              TIMESTAMP      NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMP      NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_monitoring_recipients_status
    ON monitoring_recipients (status);

CREATE INDEX IF NOT EXISTS idx_monitoring_recipients_compliance
    ON monitoring_recipients (current_compliance_status);

CREATE TABLE IF NOT EXISTS monitoring_period_records
(
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id      UUID          NOT NULL REFERENCES monitoring_recipients (id) ON DELETE CASCADE,
    period_code       VARCHAR(50)   NOT NULL,
    period_label      VARCHAR(100)  NOT NULL,
    gpa               NUMERIC(4, 2),
    credits_completed INTEGER,
    attendance_rate   NUMERIC(5, 2),
    compliance_status VARCHAR(50)   NOT NULL,
    support_note      TEXT,
    reported_by       UUID          NOT NULL,
    reported_at       TIMESTAMP     NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_monitoring_period UNIQUE (recipient_id, period_code)
);

CREATE INDEX IF NOT EXISTS idx_monitoring_period_recipient_id
    ON monitoring_period_records (recipient_id);

CREATE INDEX IF NOT EXISTS idx_monitoring_period_compliance
    ON monitoring_period_records (compliance_status);

CREATE TABLE IF NOT EXISTS monitoring_alerts
(
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id       UUID          NOT NULL REFERENCES monitoring_recipients (id) ON DELETE CASCADE,
    academic_period_id UUID              REFERENCES monitoring_period_records (id) ON DELETE CASCADE,
    severity          VARCHAR(50)   NOT NULL,
    status            VARCHAR(50)   NOT NULL DEFAULT 'OPEN',
    title             VARCHAR(255)  NOT NULL,
    message           TEXT          NOT NULL,
    threshold_value   NUMERIC(5, 2),
    observed_value    NUMERIC(5, 2),
    action_note       TEXT,
    triggered_at      TIMESTAMP     NOT NULL DEFAULT NOW(),
    acknowledged_by   UUID,
    acknowledged_at   TIMESTAMP,
    resolved_by       UUID,
    resolved_at       TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_monitoring_alerts_recipient_id
    ON monitoring_alerts (recipient_id);

CREATE INDEX IF NOT EXISTS idx_monitoring_alerts_status
    ON monitoring_alerts (status);

CREATE INDEX IF NOT EXISTS idx_monitoring_alerts_severity
    ON monitoring_alerts (severity);
