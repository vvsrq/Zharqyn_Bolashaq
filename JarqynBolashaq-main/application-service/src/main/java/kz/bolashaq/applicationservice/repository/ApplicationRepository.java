package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.enums.ApplicationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    List<Application> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<Application> findByUserIdAndStatus(UUID userId, ApplicationStatus status);

    Optional<Application> findByIin(String iin);
}
