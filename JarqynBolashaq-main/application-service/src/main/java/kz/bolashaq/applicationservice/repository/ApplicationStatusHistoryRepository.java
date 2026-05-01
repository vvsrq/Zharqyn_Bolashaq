package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.ApplicationStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApplicationStatusHistoryRepository
        extends JpaRepository<ApplicationStatusHistory, UUID> {

    List<ApplicationStatusHistory> findByApplicationIdOrderByOccurredAtDesc(UUID applicationId);

    boolean existsByEventId(UUID eventId);
}
