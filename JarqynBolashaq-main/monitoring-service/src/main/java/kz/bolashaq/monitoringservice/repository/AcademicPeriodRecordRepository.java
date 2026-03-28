package kz.bolashaq.monitoringservice.repository;

import kz.bolashaq.monitoringservice.entity.AcademicPeriodRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AcademicPeriodRecordRepository extends JpaRepository<AcademicPeriodRecord, UUID> {

    Optional<AcademicPeriodRecord> findByRecipientIdAndPeriodCode(UUID recipientId, String periodCode);
}
