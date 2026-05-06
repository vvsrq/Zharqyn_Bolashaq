package kz.bolashaq.reviewservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class AiAnalysisResponse {

    @JsonProperty("application_id")
    private UUID applicationId;

    @JsonProperty("analysis_data")
    private AnalysisData analysisData;

    @JsonProperty("model_version")
    private String modelVersion;

    @JsonProperty("generated_at")
    private OffsetDateTime generatedAt;

    private String status;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class AnalysisData {
        private String summary;

        @JsonProperty("extracted_achievements")
        private List<String> extractedAchievements;

        @JsonProperty("stated_goals")
        private String statedGoals;

        @JsonProperty("missing_information_flags")
        private List<String> missingInformationFlags;

        @JsonProperty("consistency_warnings")
        private List<String> consistencyWarnings;

        @JsonProperty("reviewer_support_notes")
        private String reviewerSupportNotes;

        private Integer score;

        private String tier;

        @JsonProperty("per_criterion_scores")
        private Map<String, Integer> perCriterionScores;

        @JsonProperty("per_criterion_reasoning")
        private Map<String, String> perCriterionReasoning;
    }
}
