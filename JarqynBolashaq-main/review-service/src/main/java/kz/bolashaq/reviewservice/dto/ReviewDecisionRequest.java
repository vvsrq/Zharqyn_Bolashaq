package kz.bolashaq.reviewservice.dto;

import jakarta.validation.constraints.NotNull;
import kz.bolashaq.reviewservice.entity.ApplicationStatus;

public record ReviewDecisionRequest(
        @NotNull(message = "Статус обязателен")
        ApplicationStatus status,
        String comment
) {
}
