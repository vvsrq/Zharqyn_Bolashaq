package kz.bolashaq.authservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank(message = "Email обязателен")
        @Email(message = "Некорректный email")
        String email,

        @NotBlank(message = "Код подтверждения обязателен")
        String otpCode,

        @NotBlank(message = "Новый пароль обязателен")
        @Size(min = 8, message = "Пароль должен содержать минимум 8 символов")
        String newPassword
) {}