package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.Achievement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AchievementRepository extends JpaRepository<Achievement, UUID> {

    List<Achievement> findByApplicationIdOrderBySortOrderAsc(UUID applicationId);

    void deleteByApplicationId(UUID applicationId);
}
