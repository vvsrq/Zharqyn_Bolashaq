package kz.bolashaq.applicationservice.dto;

/**
 * Типы событий, которые публикуются в Kafka топик application.events.
 * Любой сервис, шлющий событие, использует этот enum.
 */
public enum ApplicationEventType {
    SUBMITTED,
    AI_ANALYSIS_COMPLETED,
    REVIEWER_ASSIGNED,
    DOCUMENT_UPLOADED,
    DOCUMENT_VERIFIED,
    DOCUMENT_REJECTED,
    RECOMMENDATION_GIVEN,
    FINAL_DECISION,
    COMMENT_ADDED,
    STATUS_CHANGED,
    CAREER_LINKED
}
