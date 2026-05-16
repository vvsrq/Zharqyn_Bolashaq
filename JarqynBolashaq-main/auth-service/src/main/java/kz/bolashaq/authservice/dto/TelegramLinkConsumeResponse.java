package kz.bolashaq.authservice.dto;

public record TelegramLinkConsumeResponse(
        String userId,
        String email
) {}
