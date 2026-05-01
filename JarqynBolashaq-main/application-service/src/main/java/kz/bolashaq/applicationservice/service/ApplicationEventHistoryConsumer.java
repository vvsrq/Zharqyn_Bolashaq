package kz.bolashaq.applicationservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.applicationservice.dto.ApplicationEvent;
import kz.bolashaq.applicationservice.entity.ApplicationStatusHistory;
import kz.bolashaq.applicationservice.repository.ApplicationStatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.ZoneId;

/**
 * Слушает application.events и пишет события в таблицу истории.
 * Идемпотентность через UNIQUE по event_id — если консьюмер обработает одно
 * сообщение дважды, получим existsByEventId=true и просто пропустим.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationEventHistoryConsumer {

    private final ApplicationStatusHistoryRepository repository;
    private final ObjectMapper objectMapper;

    @KafkaListener(
            topics = "${app.events.topic:application.events}",
            groupId = "application-history-writer",
            containerFactory = "applicationEventKafkaListenerContainerFactory"
    )
    public void onEvent(ApplicationEvent event) {
        if (event == null || event.eventId() == null || event.applicationId() == null) {
            log.warn("Пропускаю некорректное событие: {}", event);
            return;
        }

        if (repository.existsByEventId(event.eventId())) {
            return;
        }

        String payloadJson = serializePayload(event);

        ApplicationStatusHistory record = ApplicationStatusHistory.builder()
                .applicationId(event.applicationId())
                .eventType(event.eventType())
                .fromStatus(event.fromStatus())
                .toStatus(event.toStatus())
                .actorId(event.actorId())
                .actorRole(event.actorRole())
                .comment(event.comment())
                .payload(payloadJson)
                .eventId(event.eventId())
                .occurredAt(toLocalDateTime(event))
                .build();

        repository.save(record);
        log.debug("Сохранено событие истории: {} для {}", event.eventType(), event.applicationId());
    }

    private String serializePayload(ApplicationEvent event) {
        if (event.payload() == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(event.payload());
        } catch (JsonProcessingException e) {
            log.warn("Не удалось сериализовать payload для события {}: {}",
                    event.eventId(), e.getMessage());
            return null;
        }
    }

    private LocalDateTime toLocalDateTime(ApplicationEvent event) {
        if (event.occurredAt() != null) {
            return LocalDateTime.ofInstant(event.occurredAt(), ZoneId.systemDefault());
        }
        return LocalDateTime.now();
    }
}
