package kz.bolashaq.reviewservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import kz.bolashaq.reviewservice.entity.ReviewRecommendation;

import java.util.List;

public record ReviewAssessmentRequest(
        @NotNull(message = "Recommendation обязателен")
        ReviewRecommendation recommendation,

        @NotBlank(message = "Justification обязателен")
        String justification,

        String aiOverrideNote,

        @NotEmpty(message = "Нужно указать хотя бы один критерий")
        @Valid
        List<CriterionScoreInput> scores
) {
    public record CriterionScoreInput(
            @NotBlank(message = "Criterion code обязателен")
            @Size(max = 100, message = "Criterion code слишком длинный")
            String criterionCode,

            @NotNull(message = "Score обязателен")
            @Min(value = 0, message = "Score не может быть меньше 0")
            @Max(value = 10, message = "Score не может быть больше 10")
            Integer score,

            String note
    ) {
    }
}
