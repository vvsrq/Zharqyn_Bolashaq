package kz.bolashaq.monitoringservice.repository;

import kz.bolashaq.monitoringservice.entity.AlertSeverity;
import kz.bolashaq.monitoringservice.entity.AlertStatus;
import kz.bolashaq.monitoringservice.entity.MonitoringAlert;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MonitoringAlertRepository extends JpaRepository<MonitoringAlert, UUID> {

    Optional<MonitoringAlert> findByIdAndRecipientId(UUID id, UUID recipientId);

    Optional<MonitoringAlert> findByRecipientIdAndAcademicPeriodIdAndTitle(UUID recipientId, UUID academicPeriodId, String title);

    long countByStatus(AlertStatus status);

    long countByStatusAndSeverity(AlertStatus status, AlertSeverity severity);
}
