package kz.bolashaq.notificationservice.dto;
public record NotificationEvent(
        String email,
        String otpCode,
        NotificationType type
) {}