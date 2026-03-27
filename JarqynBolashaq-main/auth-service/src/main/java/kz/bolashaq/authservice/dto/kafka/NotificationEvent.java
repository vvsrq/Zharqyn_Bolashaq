package kz.bolashaq.authservice.dto.kafka;

public record NotificationEvent(
        String email,
        String otpCode,
        NotificationType type
) {}