package kz.bolashaq.applicationservice.entity;

import jakarta.persistence.*;
import kz.bolashaq.applicationservice.entity.enums.AchievementCategory;
import kz.bolashaq.applicationservice.entity.enums.AchievementLevel;
import kz.bolashaq.applicationservice.entity.enums.AchievementResult;
import lombok.*;

import java.util.UUID;

@Entity
@Table(
        name = "achievements",
        uniqueConstraints = @UniqueConstraint(columnNames = {"application_id", "sort_order"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Achievement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 50)
    private AchievementCategory category;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "organizer", length = 255)
    private String organizer;

    @Column(name = "subject_area", length = 100)
    private String subjectArea;

    @Enumerated(EnumType.STRING)
    @Column(name = "achievement_level", length = 50)
    private AchievementLevel achievementLevel;

    @Enumerated(EnumType.STRING)
    @Column(name = "result", length = 50)
    private AchievementResult result;

    @Column(name = "achievement_year", nullable = false)
    private Integer year;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
