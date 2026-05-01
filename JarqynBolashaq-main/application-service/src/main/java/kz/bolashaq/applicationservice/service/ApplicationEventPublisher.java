package kz.bolashaq.applicationservice.service;

import kz.bolashaq.applicationservice.dto.ApplicationEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

/**
 * Утилита для публикации событий заявки в Kafka.
 *
 * Этот класс — общий контракт для всех сервисов (application/review/admin/document).
 * При желании можно вынести в shared module; пока копируется в каждый сервис.
 *
 * Не бросает исключения наружу — публикация события не должна валить бизнес-операцию.
 * Если Kafka недоступна, мы просто логируем и идём дальше.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationEventPublisher {

    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Value("${app.events.topic:application.events}")
    private String topic;

    public void publish(ApplicationEvent event) {
        try {
            kafkaTemplate.send(
                    topic,
                    event.applicationId() != null ? event.applicationId().toString() : null,
                    event
            );
            log.debug("Опубликовано событие {} для заявки {}", event.eventType(), event.applicationId());
        } catch (Exception ex) {
            log.warn("Не удалось опубликовать событие {} для заявки {}: {}",
                    event.eventType(), event.applicationId(), ex.getMessage());
        }
    }
}
