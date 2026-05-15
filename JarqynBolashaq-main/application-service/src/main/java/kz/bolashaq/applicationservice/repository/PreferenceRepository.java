package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.Preference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface PreferenceRepository extends JpaRepository<Preference, UUID> {

    List<Preference> findByApplicationIdOrderByPriorityAsc(UUID applicationId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM Preference p WHERE p.application.id = :applicationId")
    void deleteByApplicationId(@Param("applicationId") UUID applicationId);
}
