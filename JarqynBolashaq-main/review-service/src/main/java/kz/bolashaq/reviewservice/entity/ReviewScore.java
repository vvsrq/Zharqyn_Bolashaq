package kz.bolashaq.reviewservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(
        name = "review_scores",
        uniqueConstraints = @UniqueConstraint(columnNames = {"review_id", "criterion_code"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReviewScore {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "review_id", nullable = false)
    private ReviewAssessment assessment;

    @Enumerated(EnumType.STRING)
    @Column(name = "criterion_code", nullable = false, length = 100)
    private CriterionCode criterionCode;

    @Column(name = "score", nullable = false)
    private Integer score;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;
}
