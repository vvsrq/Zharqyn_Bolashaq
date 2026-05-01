package kz.bolashaq.applicationservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.JsonNode;
import kz.bolashaq.applicationservice.entity.ApplicationStatusHistory;
import lombok.Builder;

import java.time.LocalDateTime;
import java.util.UUID;

@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApplicationHistoryItem(
        UUID id,
        ApplicationEventType eventType,
        String fromStatus,
        String toStatus,
        UUID actorId,
        String actorRole,
        String comment,
        JsonNode payload,
        LocalDateTime occurredAt
) {
    public static ApplicationHistoryItem from(ApplicationStatusHistory entity, JsonNode payloadNode) {
        return ApplicationHistoryItem.builder()
                .id(entity.getId())
                .eventType(entity.getEventType())
                .fromStatus(entity.getFromStatus())
                .toStatus(entity.getToStatus())
                .actorId(entity.getActorId())
                .actorRole(entity.getActorRole())
                .comment(entity.getComment())
                .payload(payloadNode)
                .occurredAt(entity.getOccurredAt())
                .build();
    }
}
