package kz.bolashaq.notificationservice.kafka;

import kz.bolashaq.notificationservice.dto.ApplicationEvent;
import kz.bolashaq.notificationservice.dto.ApplicationEventType;
import kz.bolashaq.notificationservice.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

import java.util.Map;

/**
 * Слушает application.events и шлёт email кандидату на ключевые события.
 * Email берём из payload (его кладёт application-service).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationEventConsumer {

    private final EmailService emailService;

    @KafkaListener(
            topics = "${app.events.topic:application.events}",
            groupId = "notification-application-events",
            containerFactory = "applicationEventKafkaListenerContainerFactory"
    )
    public void onEvent(ApplicationEvent event) {
        if (event == null || event.eventType() == null) {
            return;
        }

        String email = extractEmail(event);
        if (email == null) {
            log.debug("Событие {} без userEmail — пропускаю отправку",
                    event.eventType());
            return;
        }

        switch (event.eventType()) {
            case SUBMITTED -> emailService.sendApplicationSubmitted(email);
            case FINAL_DECISION -> emailService.sendFinalDecision(
                    email, event.toStatus(), event.comment());
            case DOCUMENT_REJECTED -> emailService.sendDocumentRejected(
                    email, event.comment());
            case COMMENT_ADDED -> {
                if ("WAITING_DOCUMENTS".equals(event.toStatus())) {
                    emailService.sendWaitingDocuments(email, event.comment());
                }
            }
            default -> {
                // прочие события не шлём в email (timeline пишется в БД через
                // application-service consumer)
            }
        }
    }

    @SuppressWarnings("unchecked")
    private String extractEmail(ApplicationEvent event) {
        if (event.payload() == null) {
            return null;
        }
        Object emailObj = event.payload().get("userEmail");
        return emailObj instanceof String s && !s.isBlank() ? s : null;
    }
}
