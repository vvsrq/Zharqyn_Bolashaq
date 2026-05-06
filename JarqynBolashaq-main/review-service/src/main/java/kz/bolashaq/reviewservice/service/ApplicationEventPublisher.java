package kz.bolashaq.reviewservice.service;

import kz.bolashaq.reviewservice.dto.ApplicationEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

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
