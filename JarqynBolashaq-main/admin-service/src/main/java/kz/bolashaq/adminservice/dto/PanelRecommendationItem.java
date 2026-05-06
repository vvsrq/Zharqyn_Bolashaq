package kz.bolashaq.adminservice.dto;

import java.util.UUID;

public record PanelRecommendationItem(
        UUID applicationId,
        String applicantName,
        String region,
        UUID programId,
        String programName,
        Integer grantQuota,
        Integer aiScore,
        Integer reviewerTotalScore,
        String recommendation,
        String reviewerEmail,
        boolean aiOverrideUsed,
        String socialStatus
) {
}
