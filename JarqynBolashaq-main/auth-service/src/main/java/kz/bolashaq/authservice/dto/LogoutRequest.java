package kz.bolashaq.authservice.dto;

import jakarta.validation.constraints.NotBlank;

public record LogoutRequest(
        @NotBlank(message = "Refresh token обязателен для выхода")
        String refreshToken
) {}