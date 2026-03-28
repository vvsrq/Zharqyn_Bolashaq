package kz.bolashaq.applicationservice.dto;

import kz.bolashaq.applicationservice.entity.Achievement;
import kz.bolashaq.applicationservice.entity.enums.AchievementCategory;
import kz.bolashaq.applicationservice.entity.enums.AchievementLevel;
import kz.bolashaq.applicationservice.entity.enums.AchievementResult;
import lombok.Builder;
import lombok.Data;

import java.util.UUID;

@Data
@Builder
public class AchievementResponse {

    private UUID id;
    private Integer sortOrder;
    private AchievementCategory category;
    private String title;
    private String organizer;
    private String subjectArea;
    private AchievementLevel achievementLevel;
    private AchievementResult result;
    private Integer year;
    private String description;

    public static AchievementResponse from(Achievement achievement) {
        if (achievement == null) {
            return null;
        }

        return AchievementResponse.builder()
                .id(achievement.getId())
                .sortOrder(achievement.getSortOrder())
                .category(achievement.getCategory())
                .title(achievement.getTitle())
                .organizer(achievement.getOrganizer())
                .subjectArea(achievement.getSubjectArea())
                .achievementLevel(achievement.getAchievementLevel())
                .result(achievement.getResult())
                .year(achievement.getYear())
                .description(achievement.getDescription())
                .build();
    }
}
