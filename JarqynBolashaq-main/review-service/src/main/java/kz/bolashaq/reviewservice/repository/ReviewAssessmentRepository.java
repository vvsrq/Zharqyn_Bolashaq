package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.ReviewAssessment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ReviewAssessmentRepository extends JpaRepository<ReviewAssessment, UUID> {

    @EntityGraph(attributePaths = "scores")
    Optional<ReviewAssessment> findByApplicationId(UUID applicationId);
}
