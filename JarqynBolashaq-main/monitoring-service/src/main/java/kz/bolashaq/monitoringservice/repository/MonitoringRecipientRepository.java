package kz.bolashaq.monitoringservice.repository;

import kz.bolashaq.monitoringservice.entity.ComplianceStatus;
import kz.bolashaq.monitoringservice.entity.MonitoringRecipient;
import kz.bolashaq.monitoringservice.entity.RecipientMonitoringStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MonitoringRecipientRepository extends JpaRepository<MonitoringRecipient, UUID> {

    @EntityGraph(attributePaths = {"periods", "alerts"})
    Optional<MonitoringRecipient> findByApplicationId(UUID applicationId);

    @EntityGraph(attributePaths = {"periods", "alerts"})
    List<MonitoringRecipient> findAllByOrderByActivatedAtDesc();

    long countByStatus(RecipientMonitoringStatus status);

    long countByCurrentComplianceStatus(ComplianceStatus status);
}
