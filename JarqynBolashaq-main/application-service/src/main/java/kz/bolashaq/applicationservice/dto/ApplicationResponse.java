package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.enums.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
public class ApplicationResponse {

    private UUID id;
    private UUID userId;
    private String userEmail;
    private String iin;
    private ApplicationStatus status;
    private String currentStep;
    private LocalDateTime submittedAt;
    private String comment;
    private String essay;
    private String motivationLetter;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    private PersonalDataResponse personalData;
    private EducationResponse education;
    private List<PreferenceResponse> preferences;
    private List<AchievementResponse> achievements;

    public static ApplicationResponse from(Application app) {
        return ApplicationResponse.builder()
                .id(app.getId())
                .userId(app.getUserId())
                .userEmail(app.getUserEmail())
                .iin(app.getIin())
                .status(app.getStatus())
                .currentStep(app.getCurrentStep())
                .submittedAt(app.getSubmittedAt())
                .comment(app.getComment())
                .essay(app.getEssay())
                .motivationLetter(app.getMotivationLetter())
                .createdAt(app.getCreatedAt())
                .updatedAt(app.getUpdatedAt())
                .personalData(PersonalDataResponse.from(app.getPersonalData()))
                .education(EducationResponse.from(app.getEducation()))
                .preferences(app.getPreferences() == null ? List.of() :
                        app.getPreferences().stream().map(PreferenceResponse::from).toList())
                .achievements(app.getAchievements() == null ? List.of() :
                        app.getAchievements().stream().map(AchievementResponse::from).toList())
                .build();
    }
}
