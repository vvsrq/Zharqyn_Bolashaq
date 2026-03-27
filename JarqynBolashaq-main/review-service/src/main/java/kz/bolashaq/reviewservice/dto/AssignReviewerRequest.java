package kz.bolashaq.reviewservice.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record AssignReviewerRequest(
        @NotBlank(message = "Email reviewer обязателен")
        @Email(message = "Некорректный формат email")
        String reviewerEmail
) {
}
