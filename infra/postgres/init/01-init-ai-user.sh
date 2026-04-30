#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  -- AI-сервис: отдельный пользователь
  CREATE USER ${AI_DB_USER} WITH PASSWORD '${AI_DB_PASSWORD}';
  GRANT CONNECT ON DATABASE ${POSTGRES_DB} TO ${AI_DB_USER};
  -- CREATE на БД нужен потому что AI-сервис при старте делает
  -- CREATE SCHEMA IF NOT EXISTS — Postgres проверяет привилегию ДО IF NOT EXISTS.
  GRANT CREATE ON DATABASE ${POSTGRES_DB} TO ${AI_DB_USER};

  -- Своя схема для AI (изолируем от Java-сервисов)
  CREATE SCHEMA IF NOT EXISTS ai_analysis AUTHORIZATION ${AI_DB_USER};

  -- На public-схему: только чтение (на случай если что-то понадобится)
  GRANT USAGE ON SCHEMA public TO ${AI_DB_USER};

  -- На свою схему ai_analysis (он уже owner — права у него полные)
  -- Но явно фиксируем на будущее (если кто-то поменяет owner):
  GRANT USAGE, CREATE ON SCHEMA ai_analysis TO ${AI_DB_USER};
  ALTER DEFAULT PRIVILEGES IN SCHEMA ai_analysis
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${AI_DB_USER};
  ALTER DEFAULT PRIVILEGES IN SCHEMA ai_analysis
    GRANT USAGE, SELECT ON SEQUENCES TO ${AI_DB_USER};
EOSQL
