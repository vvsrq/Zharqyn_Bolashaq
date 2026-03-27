package kz.bolashaq.authservice.dto;

public record AuthResponse(
        String accessToken,
        String refreshToken
) {}