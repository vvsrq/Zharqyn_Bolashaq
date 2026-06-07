package kz.bolashaq.adminservice.dto;

import jakarta.validation.constraints.NotNull;
import kz.bolashaq.adminservice.entity.ApplicationStatus;

public record UpdateStatusRequest(
        @NotNull(message = "Статус обязателен")
        ApplicationStatus status,
        String comment
) {}
