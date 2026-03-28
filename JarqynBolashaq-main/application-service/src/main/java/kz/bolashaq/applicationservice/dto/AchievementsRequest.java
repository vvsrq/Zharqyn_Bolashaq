package kz.bolashaq.applicationservice.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

@Data
public class AchievementsRequest {

    @NotNull(message = "Список достижений обязателен")
    @Size(max = 20, message = "Максимально допустимо 20 достижений")
    @Valid
    private List<AchievementItemRequest> achievements;
}
