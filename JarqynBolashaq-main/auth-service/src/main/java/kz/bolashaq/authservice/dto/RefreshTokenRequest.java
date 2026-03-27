package kz.bolashaq.authservice.dto;

import jakarta.validation.constraints.NotBlank;

public record RefreshTokenRequest(
        @NotBlank(message = "Refresh token не может быть пустым")
        String refreshToken
) {}