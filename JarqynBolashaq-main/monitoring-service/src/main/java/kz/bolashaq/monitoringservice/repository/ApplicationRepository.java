package kz.bolashaq.monitoringservice.repository;

import kz.bolashaq.monitoringservice.entity.Application;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    @EntityGraph(attributePaths = "personalData")
    Optional<Application> findWithPersonalDataById(UUID id);
}
