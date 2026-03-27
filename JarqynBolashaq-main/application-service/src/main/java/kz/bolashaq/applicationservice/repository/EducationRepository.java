package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.Education;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface EducationRepository extends JpaRepository<Education, UUID> {

    Optional<Education> findByApplicationId(UUID applicationId);
}
