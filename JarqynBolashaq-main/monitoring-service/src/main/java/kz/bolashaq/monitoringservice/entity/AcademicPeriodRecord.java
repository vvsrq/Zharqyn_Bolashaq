package kz.bolashaq.monitoringservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(
        name = "monitoring_period_records",
        uniqueConstraints = @UniqueConstraint(columnNames = {"recipient_id", "period_code"})
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AcademicPeriodRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recipient_id", nullable = false)
    private MonitoringRecipient recipient;

    @Column(name = "period_code", nullable = false, length = 50)
    private String periodCode;

    @Column(name = "period_label", nullable = false, length = 100)
    private String periodLabel;

    @Column(name = "gpa", precision = 4, scale = 2)
    private BigDecimal gpa;

    @Column(name = "credits_completed")
    private Integer creditsCompleted;

    @Column(name = "attendance_rate", precision = 5, scale = 2)
    private BigDecimal attendanceRate;

    @Enumerated(EnumType.STRING)
    @Column(name = "compliance_status", nullable = false, length = 50)
    private ComplianceStatus complianceStatus;

    @Column(name = "support_note", columnDefinition = "TEXT")
    private String supportNote;

    @Column(name = "reported_by", nullable = false)
    private UUID reportedBy;

    @Column(name = "reported_at", nullable = false)
    @Builder.Default
    private LocalDateTime reportedAt = LocalDateTime.now();
}
