package kz.bolashaq.notificationservice.dto;

/**
 * Копия enum из application-service.
 * Когда вынесем shared module — заменить на импорт.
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
    STATUS_CHANGED
}
