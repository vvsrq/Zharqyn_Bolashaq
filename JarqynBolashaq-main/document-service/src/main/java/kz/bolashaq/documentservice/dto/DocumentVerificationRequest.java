package kz.bolashaq.documentservice.dto;

import jakarta.validation.constraints.NotNull;
import kz.bolashaq.documentservice.entity.enums.DocumentVerificationStatus;
import lombok.Data;

@Data
public class DocumentVerificationRequest {

    @NotNull(message = "Статус проверки обязателен")
    private DocumentVerificationStatus status;

    private String reviewComment;
}
