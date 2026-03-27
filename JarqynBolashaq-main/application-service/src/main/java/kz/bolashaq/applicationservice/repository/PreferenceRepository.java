package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.Preference;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PreferenceRepository extends JpaRepository<Preference, UUID> {

    List<Preference> findByApplicationIdOrderByPriorityAsc(UUID applicationId);

    void deleteByApplicationId(UUID applicationId);
}
