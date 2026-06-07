-- 02-create-ai-view.sql
-- Создаётся от имени суперпользователя (jarqyn) при инициализации postgres.
-- AI-сервис (ai_service user) не имеет прав CREATE на public схеме —
-- поэтому view создаём здесь, а не в Python-коде сервиса.

CREATE OR REPLACE VIEW public.applications_safe AS
SELECT
    a.id AS application_id,
    NULLIF(TRIM(CONCAT_WS(' ', pd.last_name, pd.first_name)), '') AS applicant_name,
    pd.first_name        AS first_name,
    pd.last_name         AS last_name,
    pd.gender            AS gender,
    pd.birth_date        AS birth_date,
    pd.nationality       AS nationality,
    pd.city              AS city,
    pd.region_of_residence AS region,
    pd.social_status     AS social_status,
    e.school_name        AS school_name,
    e.graduation_year    AS graduation_year,
    e.gpa                AS gpa,
    e.ent_score          AS ent_score,
    e.ent_profile        AS ent_profile,
    a.status             AS status,
    a.current_step       AS current_step,
    a.submitted_at       AS submitted_at,
    a.created_at         AS created_at,
    a.updated_at         AS updated_at,
    pr.program_id        AS priority_program_id,
    p.program_code       AS program_code,
    p.program_name       AS program_name,
    p.degree             AS program_degree,
    ra.ai_score          AS ai_score,
    ra.total_score       AS reviewer_total_score,
    ra.recommendation    AS recommendation,
    ra.final_status      AS final_status,
    ra.decided_at        AS decided_at,
    (SELECT COUNT(*) FROM achievements ach WHERE ach.application_id = a.id) AS achievements_count
FROM applications a
LEFT JOIN personal_data pd ON pd.application_id = a.id
LEFT JOIN education      e  ON e.application_id  = a.id
LEFT JOIN preferences    pr ON pr.application_id = a.id AND pr.priority = 1
LEFT JOIN programs       p  ON p.id = pr.program_id
LEFT JOIN review_assessments ra ON ra.application_id = a.id
WHERE a.status <> 'DRAFT';

-- Даём AI-сервису только чтение
GRANT SELECT ON public.applications_safe TO ai_service;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO ai_service;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ai_service;
