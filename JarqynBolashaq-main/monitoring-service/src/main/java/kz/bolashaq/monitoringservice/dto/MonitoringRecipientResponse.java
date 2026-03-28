package kz.bolashaq.monitoringservice.dto;

import kz.bolashaq.monitoringservice.entity.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record MonitoringRecipientResponse(
        UUID id,
        UUID applicationId,
        UUID recipientUserId,
        String applicantName,
        String userEmail,
        String iin,
        String institutionName,
        String specialization,
        String grantPeriodLabel,
        LocalDate grantStartDate,
        LocalDate grantEndDate,
        BigDecimal minimumGpa,
        RecipientMonitoringStatus status,
        ComplianceStatus currentComplianceStatus,
        String latestPeriodLabel,
        BigDecimal latestRecordedGpa,
        String notes,
        UUID activatedBy,
        LocalDateTime activatedAt,
        LocalDateTime updatedAt,
        List<AcademicPeriodDetail> periods,
        List<AlertDetail> alerts
) {
    public static MonitoringRecipientResponse from(MonitoringRecipient recipient) {
        return new MonitoringRecipientResponse(
                recipient.getId(),
                recipient.getApplicationId(),
                recipient.getRecipientUserId(),
                recipient.getApplicantName(),
                recipient.getUserEmail(),
                recipient.getIin(),
                recipient.getInstitutionName(),
                recipient.getSpecialization(),
                recipient.getGrantPeriodLabel(),
                recipient.getGrantStartDate(),
                recipient.getGrantEndDate(),
                recipient.getMinimumGpa(),
                recipient.getStatus(),
                recipient.getCurrentComplianceStatus(),
                recipient.getLatestPeriodLabel(),
                recipient.getLatestRecordedGpa(),
                recipient.getNotes(),
                recipient.getActivatedBy(),
                recipient.getActivatedAt(),
                recipient.getUpdatedAt(),
                recipient.getPeriods() == null ? List.of() :
                        recipient.getPeriods().stream().map(AcademicPeriodDetail::from).toList(),
                recipient.getAlerts() == null ? List.of() :
                        recipient.getAlerts().stream().map(AlertDetail::from).toList()
        );
    }

    public record AcademicPeriodDetail(
            UUID id,
            String periodCode,
            String periodLabel,
            BigDecimal gpa,
            Integer creditsCompleted,
            BigDecimal attendanceRate,
            ComplianceStatus complianceStatus,
            String supportNote,
            UUID reportedBy,
            LocalDateTime reportedAt
    ) {
        public static AcademicPeriodDetail from(AcademicPeriodRecord periodRecord) {
            return new AcademicPeriodDetail(
                    periodRecord.getId(),
                    periodRecord.getPeriodCode(),
                    periodRecord.getPeriodLabel(),
                    periodRecord.getGpa(),
                    periodRecord.getCreditsCompleted(),
                    periodRecord.getAttendanceRate(),
                    periodRecord.getComplianceStatus(),
                    periodRecord.getSupportNote(),
                    periodRecord.getReportedBy(),
                    periodRecord.getReportedAt()
            );
        }
    }

    public record AlertDetail(
            UUID id,
            UUID academicPeriodId,
            AlertSeverity severity,
            AlertStatus status,
            String title,
            String message,
            BigDecimal thresholdValue,
            BigDecimal observedValue,
            String actionNote,
            LocalDateTime triggeredAt,
            UUID acknowledgedBy,
            LocalDateTime acknowledgedAt,
            UUID resolvedBy,
            LocalDateTime resolvedAt
    ) {
        public static AlertDetail from(MonitoringAlert alert) {
            return new AlertDetail(
                    alert.getId(),
                    alert.getAcademicPeriod() == null ? null : alert.getAcademicPeriod().getId(),
                    alert.getSeverity(),
                    alert.getStatus(),
                    alert.getTitle(),
                    alert.getMessage(),
                    alert.getThresholdValue(),
                    alert.getObservedValue(),
                    alert.getActionNote(),
                    alert.getTriggeredAt(),
                    alert.getAcknowledgedBy(),
                    alert.getAcknowledgedAt(),
                    alert.getResolvedBy(),
                    alert.getResolvedAt()
            );
        }
    }
}
