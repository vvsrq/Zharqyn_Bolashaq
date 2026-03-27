package kz.bolashaq.statusservice.dto;

import kz.bolashaq.statusservice.entity.Application;
import kz.bolashaq.statusservice.entity.enums.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
public class ApplicationStatusResponse {

    private UUID id;
    private String iin;
    private ApplicationStatus status;
    private String currentStep;
    private LocalDateTime submittedAt;
    private String comment;

    public static ApplicationStatusResponse from(Application app) {
        return ApplicationStatusResponse.builder()
                .id(app.getId())
                .iin(app.getIin())
                .status(app.getStatus())
                .currentStep(app.getCurrentStep())
                .submittedAt(app.getSubmittedAt())
                .comment(app.getComment())
                .build();
    }
}
