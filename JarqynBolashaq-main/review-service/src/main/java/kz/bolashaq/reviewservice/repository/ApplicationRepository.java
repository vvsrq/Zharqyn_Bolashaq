package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.Application;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    @EntityGraph(attributePaths = {"personalData", "education", "preferences"})
    @Query("select a from Application a where a.id = :id")
    Optional<Application> findDetailedById(@Param("id") UUID id);
}
