package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.AiAnalysisSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AiAnalysisSnapshotRepository extends JpaRepository<AiAnalysisSnapshot, UUID> {

    Optional<AiAnalysisSnapshot> findByApplicationId(UUID applicationId);
}
