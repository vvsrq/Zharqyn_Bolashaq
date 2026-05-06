package kz.bolashaq.reviewservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import kz.bolashaq.reviewservice.entity.CriterionCode;
import kz.bolashaq.reviewservice.entity.ReviewRecommendation;

import java.util.List;

public record ReviewAssessmentRequest(
        @NotNull(message = "Recommendation обязателен")
        ReviewRecommendation recommendation,

        @NotNull(message = "Justification обязателен")
        String justification,

        String aiOverrideNote,

        @NotEmpty(message = "Нужно указать критерии")
        @Valid
        List<CriterionScoreInput> scores
) {
    public record CriterionScoreInput(
            @NotNull(message = "Criterion code обязателен")
            CriterionCode criterionCode,

            @NotNull(message = "Score обязателен")
            @Min(value = 0, message = "Score не может быть меньше 0")
            Integer score,

            String note
    ) {
    }
}
