package kz.bolashaq.reviewservice.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record ReviewQueueItem(
        UUID applicationId,
        String maskedApplicantName,
        String region,
        BigDecimal gpa,
        Integer entScore,
        Integer aiScore,
        String aiTier,
        String documentsProgress,
        boolean documentsAllVerified,
        long daysSinceSubmitted,
        boolean isOverdue,
        int priority
) {
}
