-- liquibase formatted sql

-- changeset application:7
-- Normalize legacy seed values to canonical enum constants.
-- Background: AI-service seed script wrote AchievementResult/AchievementLevel values
-- that were never part of the Java enums, causing admin-service detail endpoint
-- to throw "No enum constant ..." (HTTP 400) when serializing those rows.
UPDATE achievements SET result            = 'FIRST_PLACE'  WHERE result            = 'WINNER_1';
UPDATE achievements SET result            = 'SECOND_PLACE' WHERE result            = 'WINNER_2';
UPDATE achievements SET result            = 'THIRD_PLACE'  WHERE result            = 'WINNER_3';
UPDATE achievements SET achievement_level = 'NATIONAL'     WHERE achievement_level = 'REPUBLIC';
