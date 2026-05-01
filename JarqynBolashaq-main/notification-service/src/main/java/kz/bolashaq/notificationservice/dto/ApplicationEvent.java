package kz.bolashaq.notificationservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Копия record из application-service.
 * Когда вынесем shared module — заменить на импорт.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApplicationEvent(
        UUID eventId,
        UUID applicationId,
        ApplicationEventType eventType,
        UUID actorId,
        String actorRole,
        String fromStatus,
        String toStatus,
        String comment,
        Map<String, Object> payload,
        Instant occurredAt
) {}
