package kz.bolashaq.adminservice.dto;

import jakarta.validation.constraints.NotBlank;

public record AddCommentRequest(
        @NotBlank(message = "Комментарий не может быть пустым")
        String comment
) {}
