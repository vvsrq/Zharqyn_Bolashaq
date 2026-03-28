package kz.bolashaq.monitoringservice.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(
        name = "monitoring_recipients",
        uniqueConstraints = @UniqueConstraint(columnNames = "application_id")
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonitoringRecipient {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "application_id", nullable = false)
    private UUID applicationId;

    @Column(name = "recipient_user_id", nullable = false)
    private UUID recipientUserId;

    @Column(name = "user_email")
    private String userEmail;

    @Column(name = "applicant_name")
    private String applicantName;

    @Column(name = "iin", length = 12)
    private String iin;

    @Column(name = "institution_name", nullable = false)
    private String institutionName;

    @Column(name = "specialization", nullable = false)
    private String specialization;

    @Column(name = "grant_period_label", nullable = false, length = 100)
    private String grantPeriodLabel;

    @Column(name = "grant_start_date")
    private LocalDate grantStartDate;

    @Column(name = "grant_end_date")
    private LocalDate grantEndDate;

    @Column(name = "minimum_gpa", nullable = false, precision = 4, scale = 2)
    private BigDecimal minimumGpa;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    @Builder.Default
    private RecipientMonitoringStatus status = RecipientMonitoringStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_compliance_status", nullable = false, length = 50)
    @Builder.Default
    private ComplianceStatus currentComplianceStatus = ComplianceStatus.ON_TRACK;

    @Column(name = "latest_period_label", length = 100)
    private String latestPeriodLabel;

    @Column(name = "latest_recorded_gpa", precision = 4, scale = 2)
    private BigDecimal latestRecordedGpa;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "activated_by", nullable = false)
    private UUID activatedBy;

    @Column(name = "activated_at", nullable = false)
    @Builder.Default
    private LocalDateTime activatedAt = LocalDateTime.now();

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @OneToMany(mappedBy = "recipient", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("reportedAt DESC")
    @Builder.Default
    private List<AcademicPeriodRecord> periods = new ArrayList<>();

    @OneToMany(mappedBy = "recipient", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("triggeredAt DESC")
    @Builder.Default
    private List<MonitoringAlert> alerts = new ArrayList<>();
}
