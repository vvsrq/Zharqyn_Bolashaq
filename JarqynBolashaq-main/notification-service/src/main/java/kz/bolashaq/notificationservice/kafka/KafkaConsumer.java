package kz.bolashaq.notificationservice.kafka;

import kz.bolashaq.notificationservice.dto.NotificationEvent;
import kz.bolashaq.notificationservice.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class KafkaConsumer {

    private final EmailService emailService;

    @KafkaListener(topics = "notification-otp-topic", groupId = "notification-group", concurrency = "3")
    public void consumeOtpEvent(NotificationEvent event) {
        log.info("Получено событие из Kafka для {} (Тип: {})", event.email(), event.type());
        emailService.sendOtpEmail(event.email(), event.otpCode(), event.type());
    }
}