package kz.bolashaq.reviewservice.dto;

import kz.bolashaq.reviewservice.entity.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public record ReviewWorkspaceResponse(
        ApplicationDetail application,
        List<DocumentDetail> documents,
        DocumentSummary documentSummary,
        AssignmentDetail assignment,
        AssessmentDetail assessment,
        AiAnalysisDetail aiAnalysis
) {
    public static ReviewWorkspaceResponse from(
            Application application,
            List<Document> documents,
            ReviewAssignment assignment,
            String reviewerEmail,
            ReviewAssessment assessment,
            AiAnalysisDetail aiAnalysis
    ) {
        return new ReviewWorkspaceResponse(
                ApplicationDetail.from(application),
                documents.stream().map(DocumentDetail::from).toList(),
                DocumentSummary.from(documents),
                AssignmentDetail.from(assignment, reviewerEmail),
                AssessmentDetail.from(assessment),
                aiAnalysis
        );
    }

    public record AiAnalysisDetail(
            String status,
            String modelVersion,
            java.time.OffsetDateTime generatedAt,
            AnalysisData analysisData,
            String errorMessage
    ) {
        public static AiAnalysisDetail from(AiAnalysisResponse response) {
            return new AiAnalysisDetail(
                    response.getStatus(),
                    response.getModelVersion(),
                    response.getGeneratedAt(),
                    AnalysisData.from(response.getAnalysisData()),
                    null
            );
        }

        public static AiAnalysisDetail unavailable(String errorMessage) {
            return new AiAnalysisDetail(
                    "UNAVAILABLE",
                    null,
                    null,
                    null,
                    errorMessage
            );
        }
    }

    public record AnalysisData(
            String summary,
            List<String> extractedAchievements,
            String statedGoals,
            List<String> missingInformationFlags,
            List<String> consistencyWarnings,
            String reviewerSupportNotes,
            Integer score,
            String tier,
            Map<String, Integer> perCriterionScores,
            Map<String, String> perCriterionReasoning
    ) {
        static AnalysisData from(AiAnalysisResponse.AnalysisData analysisData) {
            if (analysisData == null) {
                return null;
            }

            return new AnalysisData(
                    analysisData.getSummary(),
                    analysisData.getExtractedAchievements() == null ? List.of() : analysisData.getExtractedAchievements(),
                    analysisData.getStatedGoals(),
                    analysisData.getMissingInformationFlags() == null ? List.of() : analysisData.getMissingInformationFlags(),
                    analysisData.getConsistencyWarnings() == null ? List.of() : analysisData.getConsistencyWarnings(),
                    analysisData.getReviewerSupportNotes(),
                    analysisData.getScore(),
                    analysisData.getTier(),
                    analysisData.getPerCriterionScores() == null ? Map.of() : analysisData.getPerCriterionScores(),
                    analysisData.getPerCriterionReasoning() == null ? Map.of() : analysisData.getPerCriterionReasoning()
            );
        }
    }

    public record DocumentSummary(
            int totalDocuments,
            int approvedDocuments,
            int rejectedDocuments,
            int pendingDocuments,
            boolean canApprove,
            boolean shouldRequestDocuments
    ) {
        public static DocumentSummary from(List<Document> documents) {
            int approved = 0;
            int rejected = 0;
            int pending = 0;

            for (Document document : documents) {
                DocumentVerificationStatus status = document.getVerificationStatus();
                if (status == null || status == DocumentVerificationStatus.PENDING) {
                    pending++;
                } else if (status == DocumentVerificationStatus.APPROVED) {
                    approved++;
                } else if (status == DocumentVerificationStatus.REJECTED) {
                    rejected++;
                }
            }

            int total = documents.size();
            boolean canApprove = total > 0 && rejected == 0 && pending == 0;
            boolean shouldRequestDocuments = total == 0 || rejected > 0 || pending > 0;

            return new DocumentSummary(
                    total,
                    approved,
                    rejected,
                    pending,
                    canApprove,
                    shouldRequestDocuments
            );
        }
    }

    public record ApplicationDetail(
            UUID id,
            UUID userId,
            String userEmail,
            String applicantName,
            String iin,
            ApplicationStatus status,
            String currentStep,
            LocalDateTime submittedAt,
            String comment,
            String essay,
            String motivationLetter,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            PersonalDataDetail personalData,
            EducationDetail education,
            List<PreferenceDetail> preferences,
            List<AchievementDetail> achievements
    ) {
        static ApplicationDetail from(Application application) {
            PersonalData personalData = application.getPersonalData();
            String applicantName = personalData == null ? null : Stream.of(
                            personalData.getLastName(),
                            personalData.getFirstName(),
                            personalData.getPatronymic()
                    )
                    .filter(value -> value != null && !value.isBlank())
                    .collect(Collectors.joining(" "));

            return new ApplicationDetail(
                    application.getId(),
                    application.getUserId(),
                    application.getUserEmail(),
                    applicantName,
                    application.getIin(),
                    application.getStatus(),
                    application.getCurrentStep(),
                    application.getSubmittedAt(),
                    application.getComment(),
                    application.getEssay(),
                    application.getMotivationLetter(),
                    application.getCreatedAt(),
                    application.getUpdatedAt(),
                    PersonalDataDetail.from(application.getPersonalData()),
                    EducationDetail.from(application.getEducation()),
                    application.getPreferences() == null
                            ? List.of()
                            : application.getPreferences().stream().map(PreferenceDetail::from).toList(),
                    application.getAchievements() == null
                            ? List.of()
                            : application.getAchievements().stream().map(AchievementDetail::from).toList()
            );
        }
    }

    public record PersonalDataDetail(
            String firstName,
            String lastName,
            String patronymic,
            LocalDate birthDate,
            String gender,
            String phone,
            String city,
            String address,
            String nationality,
            SocialStatus socialStatus,
            String regionOfResidence
    ) {
        static PersonalDataDetail from(PersonalData personalData) {
            if (personalData == null) {
                return null;
            }
            return new PersonalDataDetail(
                    personalData.getFirstName(),
                    personalData.getLastName(),
                    personalData.getPatronymic(),
                    personalData.getBirthDate(),
                    personalData.getGender(),
                    personalData.getPhone(),
                    personalData.getCity(),
                    personalData.getAddress(),
                    personalData.getNationality(),
                    personalData.getSocialStatus(),
                    personalData.getRegionOfResidence()
            );
        }
    }

    public record EducationDetail(
            String schoolName,
            Integer graduationYear,
            BigDecimal gpa,
            Integer entScore,
            String entCertificateNum,
            String entProfile
    ) {
        static EducationDetail from(Education education) {
            if (education == null) {
                return null;
            }
            return new EducationDetail(
                    education.getSchoolName(),
                    education.getGraduationYear(),
                    education.getGpa(),
                    education.getEntScore(),
                    education.getEntCertificateNum(),
                    education.getEntProfile()
            );
        }
    }

    public record PreferenceDetail(
            UUID id,
            Integer priority,
            String regionId,
            UUID universityId,
            UUID programId
    ) {
        static PreferenceDetail from(Preference preference) {
            return new PreferenceDetail(
                    preference.getId(),
                    preference.getPriority(),
                    preference.getRegionId(),
                    preference.getUniversityId(),
                    preference.getProgramId()
            );
        }
    }

    public record AchievementDetail(
            UUID id,
            Integer sortOrder,
            AchievementCategory category,
            String title,
            String organizer,
            String subjectArea,
            AchievementLevel achievementLevel,
            AchievementResult result,
            Integer year,
            String description
    ) {
        static AchievementDetail from(Achievement achievement) {
            return new AchievementDetail(
                    achievement.getId(),
                    achievement.getSortOrder(),
                    achievement.getCategory(),
                    achievement.getTitle(),
                    achievement.getOrganizer(),
                    achievement.getSubjectArea(),
                    achievement.getAchievementLevel(),
                    achievement.getResult(),
                    achievement.getYear(),
                    achievement.getDescription()
            );
        }
    }

    public record DocumentDetail(
            UUID id,
            UUID achievementId,
            DocumentType type,
            String fileName,
            String url,
            LocalDateTime uploadedAt,
            DocumentVerificationStatus verificationStatus,
            String reviewComment,
            UUID reviewedBy,
            LocalDateTime reviewedAt
    ) {
        static DocumentDetail from(Document document) {
            return new DocumentDetail(
                    document.getId(),
                    document.getAchievementId(),
                    document.getType(),
                    document.getFileName(),
                    document.getUrl(),
                    document.getUploadedAt(),
                    document.getVerificationStatus(),
                    document.getReviewComment(),
                    document.getReviewedBy(),
                    document.getReviewedAt()
            );
        }
    }

    public record AssignmentDetail(
            UUID id,
            UUID applicationId,
            UUID reviewerId,
            String reviewerEmail,
            UUID assignedBy,
            LocalDateTime assignedAt
    ) {
        static AssignmentDetail from(ReviewAssignment assignment, String reviewerEmail) {
            if (assignment == null) {
                return null;
            }
            return new AssignmentDetail(
                    assignment.getId(),
                    assignment.getApplicationId(),
                    assignment.getReviewerId(),
                    reviewerEmail,
                    assignment.getAssignedBy(),
                    assignment.getAssignedAt()
            );
        }
    }

    public record AssessmentDetail(
            UUID id,
            UUID applicationId,
            UUID reviewerId,
            ReviewRecommendation recommendation,
            String justification,
            String aiOverrideNote,
            Integer totalScore,
            Integer aiScore,
            ApplicationStatus finalStatus,
            String finalComment,
            UUID decidedBy,
            LocalDateTime decidedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            List<ScoreDetail> scores
    ) {
        public static AssessmentDetail from(ReviewAssessment assessment) {
            if (assessment == null) {
                return null;
            }
            return new AssessmentDetail(
                    assessment.getId(),
                    assessment.getApplicationId(),
                    assessment.getReviewerId(),
                    assessment.getRecommendation(),
                    assessment.getJustification(),
                    assessment.getAiOverrideNote(),
                    assessment.getTotalScore(),
                    assessment.getAiScore(),
                    assessment.getFinalStatus(),
                    assessment.getFinalComment(),
                    assessment.getDecidedBy(),
                    assessment.getDecidedAt(),
                    assessment.getCreatedAt(),
                    assessment.getUpdatedAt(),
                    assessment.getScores() == null
                            ? List.of()
                            : assessment.getScores().stream().map(ScoreDetail::from).toList()
            );
        }
    }

    public record ScoreDetail(
            UUID id,
            CriterionCode criterionCode,
            Integer score,
            String note
    ) {
        static ScoreDetail from(ReviewScore score) {
            return new ScoreDetail(
                    score.getId(),
                    score.getCriterionCode(),
                    score.getScore(),
                    score.getNote()
            );
        }
    }
}
