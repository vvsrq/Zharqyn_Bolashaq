package kz.bolashaq.reviewservice.dto;

import kz.bolashaq.reviewservice.entity.Application;
import kz.bolashaq.reviewservice.entity.PersonalData;
import kz.bolashaq.reviewservice.entity.ReviewAssessment;
import kz.bolashaq.reviewservice.entity.ReviewAssignment;

import java.time.LocalDateTime;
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
        String recommendation
) {
    public static ReviewApplicationListItem from(
            ReviewAssignment assignment,
            Application application,
            ReviewAssessment assessment
    ) {
        PersonalData pd = application.getPersonalData();
        String applicantName = pd == null ? null : Stream.of(
                        pd.getLastName(),
                        pd.getFirstName(),
                        pd.getPatronymic()
                )
                .filter(value -> value != null && !value.isBlank())
                .collect(Collectors.joining(" "));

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
                        : assessment.getRecommendation().name()
        );
    }
}
