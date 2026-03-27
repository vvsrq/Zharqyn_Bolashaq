package kz.bolashaq.reviewservice.dto;

import kz.bolashaq.reviewservice.entity.ReviewAssignment;

import java.time.LocalDateTime;
import java.util.UUID;

public record ReviewAssignmentResponse(
        UUID id,
        UUID applicationId,
        UUID reviewerId,
        String reviewerEmail,
        UUID assignedBy,
        LocalDateTime assignedAt
) {
    public static ReviewAssignmentResponse from(ReviewAssignment assignment, String reviewerEmail) {
        return new ReviewAssignmentResponse(
                assignment.getId(),
                assignment.getApplicationId(),
                assignment.getReviewerId(),
                reviewerEmail,
                assignment.getAssignedBy(),
                assignment.getAssignedAt()
        );
    }
}
