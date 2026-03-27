package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.ReviewAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReviewAssignmentRepository extends JpaRepository<ReviewAssignment, UUID> {
    Optional<ReviewAssignment> findByApplicationId(UUID applicationId);

    List<ReviewAssignment> findByReviewerIdOrderByAssignedAtDesc(UUID reviewerId);
}
