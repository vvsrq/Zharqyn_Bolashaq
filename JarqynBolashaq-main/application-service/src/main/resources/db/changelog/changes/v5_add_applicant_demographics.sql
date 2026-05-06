-- liquibase formatted sql

-- changeset application:demographics-1
ALTER TABLE personal_data
    ADD COLUMN IF NOT EXISTS social_status        VARCHAR(50),
    ADD COLUMN IF NOT EXISTS region_of_residence  VARCHAR(100);
