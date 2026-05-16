package kz.bolashaq.reviewservice.dto;

import kz.bolashaq.reviewservice.entity.Application;
import kz.bolashaq.reviewservice.entity.Document;
import kz.bolashaq.reviewservice.entity.DocumentVerificationStatus;
import kz.bolashaq.reviewservice.entity.PersonalData;
import kz.bolashaq.reviewservice.entity.ReviewAssessment;
import kz.bolashaq.reviewservice.entity.ReviewAssignment;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

public record ReviewApplicationListItem(
        UUID applicationId,
        String applicantName,
        String iin,
        String userEmail,
        String status,
        LocalDateTime submittedAt,
        LocalDateTime assignedAt,
        String recommendation,
        String region,
        BigDecimal gpa,
        Integer entScore,
        Integer aiScore,
        String aiTier,
        Long daysSinceSubmission,
        Integer approvedDocsCount,
        Integer totalDocsCount,
        Boolean hasRejectedDocs
) {
    public static ReviewApplicationListItem from(
            ReviewAssignment assignment,
            Application application,
            ReviewAssessment assessment,
            List<Document> documents,
            Integer aiScoreSnapshot
    ) {
        PersonalData pd = application.getPersonalData();
        String applicantName = pd == null ? null : Stream.of(
                        pd.getLastName(),
                        pd.getFirstName(),
                        pd.getPatronymic()
                )
                .filter(value -> value != null && !value.isBlank())
                .collect(Collectors.joining(" "));

        Integer aiScore = assessment != null && assessment.getAiScore() != null
                ? assessment.getAiScore()
                : aiScoreSnapshot;

        int approved = 0;
        int rejected = 0;
        int total = documents == null ? 0 : documents.size();
        if (documents != null) {
            for (Document d : documents) {
                DocumentVerificationStatus s = d.getVerificationStatus();
                if (s == DocumentVerificationStatus.APPROVED) approved++;
                else if (s == DocumentVerificationStatus.REJECTED) rejected++;
            }
        }

        Long days = application.getSubmittedAt() == null
                ? null
                : ChronoUnit.DAYS.between(application.getSubmittedAt(), LocalDateTime.now());

        return new ReviewApplicationListItem(
                application.getId(),
                applicantName,
                application.getIin(),
                application.getUserEmail(),
                application.getStatus().name(),
                application.getSubmittedAt(),
                assignment.getAssignedAt(),
                assessment == null || assessment.getRecommendation() == null
                        ? null
                        : assessment.getRecommendation().name(),
                pd == null ? null : pd.getRegionOfResidence(),
                application.getEducation() == null ? null : application.getEducation().getGpa(),
                application.getEducation() == null ? null : application.getEducation().getEntScore(),
                aiScore,
                computeTier(aiScore),
                days,
                approved,
                total,
                rejected > 0
        );
    }

    private static String computeTier(Integer aiScore) {
        if (aiScore == null) return null;
        if (aiScore >= 80) return "STRONG";
        if (aiScore >= 50) return "MEDIUM";
        return "WEAK";
    }
}
