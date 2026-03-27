package kz.bolashaq.reviewservice.dto;

import kz.bolashaq.reviewservice.entity.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public record ReviewWorkspaceResponse(
        ApplicationDetail application,
        List<DocumentDetail> documents,
        AssignmentDetail assignment,
        AssessmentDetail assessment
) {
    public static ReviewWorkspaceResponse from(
            Application application,
            List<Document> documents,
            ReviewAssignment assignment,
            String reviewerEmail,
            ReviewAssessment assessment
    ) {
        return new ReviewWorkspaceResponse(
                ApplicationDetail.from(application),
                documents.stream().map(DocumentDetail::from).toList(),
                AssignmentDetail.from(assignment, reviewerEmail),
                AssessmentDetail.from(assessment)
        );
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
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            PersonalDataDetail personalData,
            EducationDetail education,
            List<PreferenceDetail> preferences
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
                    application.getCreatedAt(),
                    application.getUpdatedAt(),
                    PersonalDataDetail.from(application.getPersonalData()),
                    EducationDetail.from(application.getEducation()),
                    application.getPreferences() == null
                            ? List.of()
                            : application.getPreferences().stream().map(PreferenceDetail::from).toList()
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
            String nationality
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
                    personalData.getNationality()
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

    public record DocumentDetail(
            UUID id,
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
            String criterionCode,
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
