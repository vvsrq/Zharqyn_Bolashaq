package kz.bolashaq.authservice.dto;

public record TelegramLinkResponse(
        String token,
        String deepLinkUrl,
        long ttlSeconds
) {}
