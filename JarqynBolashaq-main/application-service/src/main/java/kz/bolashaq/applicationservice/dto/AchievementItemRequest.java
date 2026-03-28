package kz.bolashaq.applicationservice.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import kz.bolashaq.applicationservice.entity.enums.AchievementCategory;
import kz.bolashaq.applicationservice.entity.enums.AchievementLevel;
import kz.bolashaq.applicationservice.entity.enums.AchievementResult;
import lombok.Data;

import java.util.UUID;

@Data
public class AchievementItemRequest {

    private UUID id;

    @NotNull(message = "Категория достижения обязательна")
    private AchievementCategory category;

    @NotBlank(message = "Название достижения обязательно")
    @Size(max = 255, message = "Название достижения должно быть не длиннее 255 символов")
    private String title;

    @Size(max = 255, message = "Организатор должен быть не длиннее 255 символов")
    private String organizer;

    @Size(max = 100, message = "Предметная область должна быть не длиннее 100 символов")
    private String subjectArea;

    private AchievementLevel achievementLevel;

    private AchievementResult result;

    @NotNull(message = "Год достижения обязателен")
    @Min(value = 1900, message = "Год достижения указан некорректно")
    @Max(value = 2100, message = "Год достижения указан некорректно")
    private Integer year;

    @Size(max = 4000, message = "Описание достижения должно быть не длиннее 4000 символов")
    private String description;
}
