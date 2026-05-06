package kz.bolashaq.adminservice.dto;

import java.util.List;
import java.util.Map;

public record AnalyticsResponse(
        long totalApplications,
        Map<String, Long> byStatus,
        double conversionRate,
        Double avgAIScore,
        Double avgReviewerScore,
        List<RegionStats> byRegion,
        List<RejectionKeyword> topRejectionReasons
) {
    public record RegionStats(
            String region,
            long total,
            long approved,
            Double avgAIScore,
            Double avgReviewerScore
    ) {
    }

    public record RejectionKeyword(
            String keyword,
            long count
    ) {
    }
}
