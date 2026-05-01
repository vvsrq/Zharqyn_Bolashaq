package kz.bolashaq.applicationservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Сообщение в Kafka топик application.events.
 * Формат единый для всех сервисов-продюсеров.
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
) {
    public static Builder builder() {
        return new Builder();
    }

    public static class Builder {
        private UUID eventId = UUID.randomUUID();
        private UUID applicationId;
        private ApplicationEventType eventType;
        private UUID actorId;
        private String actorRole;
        private String fromStatus;
        private String toStatus;
        private String comment;
        private Map<String, Object> payload;
        private Instant occurredAt = Instant.now();

        public Builder eventId(UUID v) { this.eventId = v; return this; }
        public Builder applicationId(UUID v) { this.applicationId = v; return this; }
        public Builder eventType(ApplicationEventType v) { this.eventType = v; return this; }
        public Builder actorId(UUID v) { this.actorId = v; return this; }
        public Builder actorRole(String v) { this.actorRole = v; return this; }
        public Builder fromStatus(String v) { this.fromStatus = v; return this; }
        public Builder toStatus(String v) { this.toStatus = v; return this; }
        public Builder comment(String v) { this.comment = v; return this; }
        public Builder payload(Map<String, Object> v) { this.payload = v; return this; }
        public Builder occurredAt(Instant v) { this.occurredAt = v; return this; }

        public ApplicationEvent build() {
            return new ApplicationEvent(eventId, applicationId, eventType, actorId,
                    actorRole, fromStatus, toStatus, comment, payload, occurredAt);
        }
    }
}
