package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.PersonalData;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface PersonalDataRepository extends JpaRepository<PersonalData, UUID> {

    Optional<PersonalData> findByApplicationId(UUID applicationId);
}
