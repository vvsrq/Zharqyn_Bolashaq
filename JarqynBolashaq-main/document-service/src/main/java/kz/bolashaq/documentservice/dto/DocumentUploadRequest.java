package kz.bolashaq.documentservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import kz.bolashaq.documentservice.entity.enums.DocumentType;
import lombok.Data;

@Data
public class DocumentUploadRequest {

    @NotNull(message = "Тип документа обязателен")
    private DocumentType type;

    @NotBlank(message = "Имя файла обязательно")
    private String fileName;

    @NotBlank(message = "URL файла обязателен")
    private String url;
}
