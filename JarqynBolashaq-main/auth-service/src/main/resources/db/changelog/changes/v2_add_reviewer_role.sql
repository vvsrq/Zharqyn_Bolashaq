-- liquibase formatted sql

-- changeset developer:2
INSERT INTO roles (name) VALUES ('ROLE_REVIEWER') ON CONFLICT DO NOTHING;
