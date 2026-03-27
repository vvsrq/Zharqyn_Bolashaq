package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.enums.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
public class ApplicationSummaryResponse {

    private UUID id;
    private String iin;
    private ApplicationStatus status;
    private String currentStep;
    private LocalDateTime submittedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static ApplicationSummaryResponse from(Application app) {
        return ApplicationSummaryResponse.builder()
                .id(app.getId())
                .iin(app.getIin())
                .status(app.getStatus())
                .currentStep(app.getCurrentStep())
                .submittedAt(app.getSubmittedAt())
                .createdAt(app.getCreatedAt())
                .updatedAt(app.getUpdatedAt())
                .build();
    }
}
