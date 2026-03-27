package kz.bolashaq.authservice.dto;

import jakarta.validation.constraints.NotBlank;

public record GoogleLoginRequest(
        @NotBlank(message = "Google ID Token не может быть пустым")
        String idToken
) {}