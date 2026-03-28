package kz.bolashaq.adminservice.repository;

import kz.bolashaq.adminservice.entity.Application;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface AdminApplicationRepository
        extends JpaRepository<Application, UUID>, JpaSpecificationExecutor<Application> {

    @EntityGraph(attributePaths = {"personalData", "education", "preferences"})
    Optional<Application> findDetailedById(UUID id);
}
