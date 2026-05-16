package kz.bolashaq.monitoringservice.service;

import kz.bolashaq.monitoringservice.dto.*;
import kz.bolashaq.monitoringservice.entity.*;
import kz.bolashaq.monitoringservice.repository.AcademicPeriodRecordRepository;
import kz.bolashaq.monitoringservice.repository.ApplicationRepository;
import kz.bolashaq.monitoringservice.repository.MonitoringAlertRepository;
import kz.bolashaq.monitoringservice.repository.MonitoringRecipientRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class MonitoringService {

    private static final String LOW_GPA_ALERT_TITLE = "GPA ниже порога";
    private static final String COMPLIANCE_ALERT_TITLE = "Риск несоблюдения условий гранта";

    private final MonitoringRecipientRepository monitoringRecipientRepository;
    private final AcademicPeriodRecordRepository academicPeriodRecordRepository;
    private final MonitoringAlertRepository monitoringAlertRepository;
    private final ApplicationRepository applicationRepository;

    @Transactional
    public MonitoringRecipientResponse activateRecipient(
            UUID applicationId,
            UUID currentUserId,
            boolean isAdmin,
            ActivateMonitoringRecipientRequest request
    ) {
        requireAdmin(isAdmin);

        Application application = applicationRepository.findWithPersonalDataById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));

        if (!"APPROVED".equals(application.getStatus())) {
            throw new IllegalArgumentException("Мониторинг можно открыть только для одобренной заявки");
        }

        MonitoringRecipient recipient = monitoringRecipientRepository.findByApplicationId(applicationId)
                .orElseGet(() -> MonitoringRecipient.builder()
                        .applicationId(applicationId)
                        .recipientUserId(application.getUserId())
                        .activatedBy(currentUserId)
                        .activatedAt(LocalDateTime.now())
                        .minimumGpa(new BigDecimal("3.00"))
                        .build());

        recipient.setRecipientUserId(application.getUserId());
        recipient.setUserEmail(application.getUserEmail());
        recipient.setIin(application.getIin());
        recipient.setApplicantName(buildApplicantName(application));
        recipient.setInstitutionName(normalize(request.getInstitutionName()));
        recipient.setSpecialization(normalize(request.getSpecialization()));
        recipient.setGrantPeriodLabel(normalize(request.getGrantPeriodLabel()));
        recipient.setGrantStartDate(request.getGrantStartDate());
        recipient.setGrantEndDate(request.getGrantEndDate());
        recipient.setMinimumGpa(request.getMinimumGpa() == null ? new BigDecimal("3.00") : request.getMinimumGpa());
        recipient.setNotes(normalize(request.getNotes()));
        recipient.setStatus(RecipientMonitoringStatus.ACTIVE);

        return MonitoringRecipientResponse.from(monitoringRecipientRepository.save(recipient));
    }

    @Transactional(readOnly = true)
    public MonitoringRecipientResponse getRecipient(UUID applicationId, boolean isAdmin) {
        requireAdmin(isAdmin);
        return MonitoringRecipientResponse.from(findRecipient(applicationId));
    }

    @Transactional(readOnly = true)
    public List<MonitoringRecipientListItemResponse> listRecipients(
            boolean isAdmin,
            RecipientMonitoringStatus status,
            ComplianceStatus complianceStatus
    ) {
        requireAdmin(isAdmin);

        return monitoringRecipientRepository.findAllByOrderByActivatedAtDesc().stream()
                .filter(recipient -> status == null || recipient.getStatus() == status)
                .filter(recipient -> complianceStatus == null || recipient.getCurrentComplianceStatus() == complianceStatus)
                .map(MonitoringRecipientListItemResponse::from)
                .toList();
    }

    @Transactional
    public MonitoringRecipientResponse.AcademicPeriodDetail upsertAcademicPeriod(
            UUID applicationId,
            UUID currentUserId,
            boolean isAdmin,
            UpsertAcademicPeriodRequest request
    ) {
        requireAdmin(isAdmin);

        MonitoringRecipient recipient = findRecipient(applicationId);

        AcademicPeriodRecord periodRecord = academicPeriodRecordRepository
                .findByRecipientIdAndPeriodCode(recipient.getId(), request.getPeriodCode().trim())
                .orElseGet(() -> AcademicPeriodRecord.builder()
                        .recipient(recipient)
                        .periodCode(request.getPeriodCode().trim())
                        .build());

        ComplianceStatus complianceStatus = request.getComplianceStatus() == null
                ? deriveComplianceStatus(recipient.getMinimumGpa(), request.getGpa(), request.getAttendanceRate())
                : request.getComplianceStatus();

        periodRecord.setRecipient(recipient);
        periodRecord.setPeriodCode(request.getPeriodCode().trim());
        periodRecord.setPeriodLabel(normalize(request.getPeriodLabel()));
        periodRecord.setGpa(request.getGpa());
        periodRecord.setCreditsCompleted(request.getCreditsCompleted());
        periodRecord.setAttendanceRate(request.getAttendanceRate());
        periodRecord.setComplianceStatus(complianceStatus);
        periodRecord.setSupportNote(normalize(request.getSupportNote()));
        periodRecord.setReportedBy(currentUserId);
        periodRecord.setReportedAt(LocalDateTime.now());

        AcademicPeriodRecord savedRecord = academicPeriodRecordRepository.save(periodRecord);

        recipient.setCurrentComplianceStatus(complianceStatus);
        recipient.setLatestPeriodLabel(savedRecord.getPeriodLabel());
        recipient.setLatestRecordedGpa(savedRecord.getGpa());
        monitoringRecipientRepository.save(recipient);

        syncLowGpaAlert(recipient, savedRecord);
        syncComplianceAlert(recipient, savedRecord);

        return MonitoringRecipientResponse.AcademicPeriodDetail.from(savedRecord);
    }

    @Transactional
    public MonitoringRecipientResponse.AlertDetail updateAlert(
            UUID applicationId,
            UUID alertId,
            UUID currentUserId,
            boolean isAdmin,
            UpdateMonitoringAlertRequest request
    ) {
        requireAdmin(isAdmin);

        MonitoringRecipient recipient = findRecipient(applicationId);
        MonitoringAlert alert = monitoringAlertRepository.findByIdAndRecipientId(alertId, recipient.getId())
                .orElseThrow(() -> new IllegalArgumentException("Алерт мониторинга не найден"));

        alert.setStatus(request.getStatus());
        alert.setActionNote(normalize(request.getActionNote()));

        if (request.getStatus() == AlertStatus.ACKNOWLEDGED) {
            alert.setAcknowledgedBy(currentUserId);
            alert.setAcknowledgedAt(LocalDateTime.now());
            alert.setResolvedBy(null);
            alert.setResolvedAt(null);
        } else if (request.getStatus() == AlertStatus.RESOLVED) {
            if (alert.getAcknowledgedBy() == null) {
                alert.setAcknowledgedBy(currentUserId);
                alert.setAcknowledgedAt(LocalDateTime.now());
            }
            alert.setResolvedBy(currentUserId);
            alert.setResolvedAt(LocalDateTime.now());
        } else {
            alert.setAcknowledgedBy(null);
            alert.setAcknowledgedAt(null);
            alert.setResolvedBy(null);
            alert.setResolvedAt(null);
        }

        return MonitoringRecipientResponse.AlertDetail.from(monitoringAlertRepository.save(alert));
    }

    @Transactional(readOnly = true)
    public MonitoringDashboardResponse getDashboardSummary(boolean isAdmin) {
        requireAdmin(isAdmin);

        return new MonitoringDashboardResponse(
                monitoringRecipientRepository.countByStatus(RecipientMonitoringStatus.ACTIVE),
                monitoringRecipientRepository.countByStatus(RecipientMonitoringStatus.ON_HOLD),
                monitoringRecipientRepository.countByStatus(RecipientMonitoringStatus.COMPLETED),
                monitoringRecipientRepository.countByStatus(RecipientMonitoringStatus.TERMINATED),
                monitoringRecipientRepository.countByCurrentComplianceStatus(ComplianceStatus.ON_TRACK),
                monitoringRecipientRepository.countByCurrentComplianceStatus(ComplianceStatus.WARNING),
                monitoringRecipientRepository.countByCurrentComplianceStatus(ComplianceStatus.NON_COMPLIANT),
                monitoringAlertRepository.countByStatus(AlertStatus.OPEN),
                monitoringAlertRepository.countByStatusAndSeverity(AlertStatus.OPEN, AlertSeverity.CRITICAL)
        );
    }

    public boolean hasAdminRole(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    private MonitoringRecipient findRecipient(UUID applicationId) {
        return monitoringRecipientRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new java.util.NoSuchElementException(
                        "Для этой заявки мониторинг ещё не активирован"));
    }

    private void requireAdmin(boolean isAdmin) {
        if (!isAdmin) {
            throw new IllegalArgumentException("Только admin может управлять мониторингом получателей гранта");
        }
    }

    private ComplianceStatus deriveComplianceStatus(
            BigDecimal minimumGpa,
            BigDecimal gpa,
            BigDecimal attendanceRate
    ) {
        if (gpa == null) {
            return ComplianceStatus.WARNING;
        }

        if (gpa.compareTo(minimumGpa) < 0) {
            return ComplianceStatus.NON_COMPLIANT;
        }

        if (attendanceRate != null && attendanceRate.compareTo(new BigDecimal("75.00")) < 0) {
            return ComplianceStatus.WARNING;
        }

        return ComplianceStatus.ON_TRACK;
    }

    private void syncLowGpaAlert(MonitoringRecipient recipient, AcademicPeriodRecord periodRecord) {
        BigDecimal gpa = periodRecord.getGpa();
        BigDecimal minimumGpa = recipient.getMinimumGpa();

        if (gpa != null && gpa.compareTo(minimumGpa) < 0) {
            AlertSeverity severity = gpa.compareTo(minimumGpa.subtract(new BigDecimal("0.50"))) < 0
                    ? AlertSeverity.CRITICAL
                    : AlertSeverity.WARNING;

            upsertAlert(
                    recipient,
                    periodRecord,
                    LOW_GPA_ALERT_TITLE,
                    severity,
                    "За период " + periodRecord.getPeriodLabel() + " GPA " + gpa +
                            " ниже минимального порога " + minimumGpa,
                    minimumGpa,
                    gpa
            );
        } else {
            resolveAlert(recipient, periodRecord, LOW_GPA_ALERT_TITLE);
        }
    }

    private void syncComplianceAlert(MonitoringRecipient recipient, AcademicPeriodRecord periodRecord) {
        if (periodRecord.getComplianceStatus() == ComplianceStatus.ON_TRACK) {
            resolveAlert(recipient, periodRecord, COMPLIANCE_ALERT_TITLE);
            return;
        }

        AlertSeverity severity = periodRecord.getComplianceStatus() == ComplianceStatus.NON_COMPLIANT
                ? AlertSeverity.CRITICAL
                : AlertSeverity.WARNING;

        String message = "За период " + periodRecord.getPeriodLabel() +
                " зафиксирован статус " + periodRecord.getComplianceStatus() +
                (periodRecord.getSupportNote() == null ? "" : ". Комментарий: " + periodRecord.getSupportNote());

        upsertAlert(
                recipient,
                periodRecord,
                COMPLIANCE_ALERT_TITLE,
                severity,
                message,
                null,
                periodRecord.getGpa()
        );
    }

    private void upsertAlert(
            MonitoringRecipient recipient,
            AcademicPeriodRecord periodRecord,
            String title,
            AlertSeverity severity,
            String message,
            BigDecimal thresholdValue,
            BigDecimal observedValue
    ) {
        MonitoringAlert alert = monitoringAlertRepository
                .findByRecipientIdAndAcademicPeriodIdAndTitle(recipient.getId(), periodRecord.getId(), title)
                .orElseGet(() -> MonitoringAlert.builder()
                        .recipient(recipient)
                        .academicPeriod(periodRecord)
                        .title(title)
                        .build());

        alert.setRecipient(recipient);
        alert.setAcademicPeriod(periodRecord);
        alert.setSeverity(severity);
        alert.setStatus(AlertStatus.OPEN);
        alert.setMessage(message);
        alert.setThresholdValue(thresholdValue);
        alert.setObservedValue(observedValue);
        alert.setTriggeredAt(LocalDateTime.now());
        alert.setResolvedBy(null);
        alert.setResolvedAt(null);
        alert.setAcknowledgedBy(null);
        alert.setAcknowledgedAt(null);

        monitoringAlertRepository.save(alert);
    }

    private void resolveAlert(MonitoringRecipient recipient, AcademicPeriodRecord periodRecord, String title) {
        monitoringAlertRepository
                .findByRecipientIdAndAcademicPeriodIdAndTitle(recipient.getId(), periodRecord.getId(), title)
                .ifPresent(alert -> {
                    alert.setStatus(AlertStatus.RESOLVED);
                    alert.setResolvedAt(LocalDateTime.now());
                    monitoringAlertRepository.save(alert);
                });
    }

    private String buildApplicantName(Application application) {
        PersonalData personalData = application.getPersonalData();
        if (personalData == null) {
            return application.getUserEmail();
        }

        return Stream.of(
                        personalData.getLastName(),
                        personalData.getFirstName(),
                        personalData.getPatronymic()
                )
                .filter(value -> value != null && !value.isBlank())
                .collect(Collectors.joining(" "));
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }

        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
