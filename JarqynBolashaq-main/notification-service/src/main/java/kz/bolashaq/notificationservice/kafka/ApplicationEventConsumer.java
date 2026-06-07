package kz.bolashaq.notificationservice.kafka;

import kz.bolashaq.notificationservice.dto.ApplicationEvent;
import kz.bolashaq.notificationservice.service.ApplicationLookupService;
import kz.bolashaq.notificationservice.service.EmailService;
import kz.bolashaq.notificationservice.service.IdempotencyService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;


@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationEventConsumer {

    private final EmailService emailService;
    private final ApplicationLookupService applicationLookupService;
    private final IdempotencyService idempotencyService;

    @KafkaListener(
            topics = "${app.events.topic:application.events}",
            groupId = "notification-application-events",
            containerFactory = "applicationEventKafkaListenerContainerFactory"
    )
    public void onEvent(ApplicationEvent event) {
        if (event == null || event.eventType() == null) {
            return;
        }

        switch (event.eventType()) {
            case SUBMITTED -> {
                String email = resolveEmail(event);
                if (email != null) emailService.sendApplicationSubmitted(email);
            }
            case FINAL_DECISION -> {
                if (isDuplicate(event)) return;
                String email = resolveEmail(event);
                if (email != null) emailService.sendFinalDecision(email, event.toStatus(), event.comment());
            }
            case DOCUMENT_REJECTED -> {
                String email = resolveEmail(event);
                if (email != null) emailService.sendDocumentRejected(email, event.comment());
            }
            case COMMENT_ADDED -> {
                if ("WAITING_DOCUMENTS".equals(event.toStatus())) {
                    String email = resolveEmail(event);
                    if (email != null) emailService.sendWaitingDocuments(email, event.comment());
                }
            }
            case STATUS_CHANGED -> {
                boolean critical = "APPROVED".equals(event.toStatus()) || "REJECTED".equals(event.toStatus());
                if (critical && isDuplicate(event)) return;
                String email = resolveEmail(event);
                if (email != null) emailService.sendStatusChanged(email, event.fromStatus(), event.toStatus(), event.comment());
            }
            case RECOMMENDATION_GIVEN ->
                    log.debug("recommendation given for {}", event.applicationId());
            // case AI_ANALYSIS_COMPLETED -> {
            //     String email = resolveEmail(event);
            //     if (email != null) {
            //         String tier = event.payload() != null ? (String) event.payload().get("aiTier") : null;
            //         emailService.sendAiAnalysisReady(email, tier);
            //     }
            // }
            default -> { /* прочие события не требуют уведомлений */ }
        }
    }

    private String resolveEmail(ApplicationEvent event) {
        String email = extractEmailFromPayload(event);
        if (email != null) return email;

        if (event.applicationId() != null) {
            email = applicationLookupService.findEmailByApplicationId(event.applicationId());
        }
        if (email == null) {
            log.debug("Событие {} без userEmail — пропускаю отправку", event.eventType());
        }
        return email;
    }

    private String extractEmailFromPayload(ApplicationEvent event) {
        if (event.payload() == null) return null;
        Object emailObj = event.payload().get("userEmail");
        return emailObj instanceof String s && !s.isBlank() ? s : null;
    }

    private boolean isDuplicate(ApplicationEvent event) {
        if (event.eventId() == null) return false;
        boolean dup = idempotencyService.isDuplicate(event.eventId());
        if (dup) log.info("Дубликат события {} [{}] — пропускаю", event.eventType(), event.eventId());
        return dup;
    }
}
