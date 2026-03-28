package kz.bolashaq.monitoringservice.dto;

import kz.bolashaq.monitoringservice.entity.ComplianceStatus;
import kz.bolashaq.monitoringservice.entity.MonitoringRecipient;
import kz.bolashaq.monitoringservice.entity.RecipientMonitoringStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record MonitoringRecipientListItemResponse(
        UUID id,
        UUID applicationId,
        String applicantName,
        String userEmail,
        String iin,
        String institutionName,
        String specialization,
        String grantPeriodLabel,
        LocalDate grantStartDate,
        LocalDate grantEndDate,
        RecipientMonitoringStatus status,
        ComplianceStatus currentComplianceStatus,
        String latestPeriodLabel,
        BigDecimal latestRecordedGpa,
        long openAlerts,
        LocalDateTime activatedAt,
        LocalDateTime updatedAt
) {
    public static MonitoringRecipientListItemResponse from(MonitoringRecipient recipient) {
        long openAlerts = recipient.getAlerts() == null ? 0 :
                recipient.getAlerts().stream()
                        .filter(alert -> alert.getStatus() == kz.bolashaq.monitoringservice.entity.AlertStatus.OPEN)
                        .count();

        return new MonitoringRecipientListItemResponse(
                recipient.getId(),
                recipient.getApplicationId(),
                recipient.getApplicantName(),
                recipient.getUserEmail(),
                recipient.getIin(),
                recipient.getInstitutionName(),
                recipient.getSpecialization(),
                recipient.getGrantPeriodLabel(),
                recipient.getGrantStartDate(),
                recipient.getGrantEndDate(),
                recipient.getStatus(),
                recipient.getCurrentComplianceStatus(),
                recipient.getLatestPeriodLabel(),
                recipient.getLatestRecordedGpa(),
                openAlerts,
                recipient.getActivatedAt(),
                recipient.getUpdatedAt()
        );
    }
}
