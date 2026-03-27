package kz.bolashaq.reviewservice.controller;

import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.reviewservice.dto.*;
import kz.bolashaq.reviewservice.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reviews")
@RequiredArgsConstructor
@Tag(name = "Review", description = "Review workflow for applicant applications")
@SecurityRequirement(name = "Bearer Authentication")
public class ReviewController {

    private final ReviewService reviewService;

    @GetMapping("/assignments/me")
    public ResponseEntity<List<ReviewApplicationListItem>> getMyAssignments(Authentication auth) {
        return ResponseEntity.ok(reviewService.getMyAssignments(extractUserId(auth)));
    }

    @GetMapping("/applications/{applicationId}")
    public ResponseEntity<ReviewWorkspaceResponse> getWorkspace(
            @PathVariable UUID applicationId,
            Authentication auth
    ) {
        return ResponseEntity.ok(reviewService.getWorkspace(applicationId, extractUserId(auth), isAdmin(auth)));
    }

    @PostMapping("/applications/{applicationId}/assign")
    public ResponseEntity<ReviewAssignmentResponse> assignReviewer(
            @PathVariable UUID applicationId,
            @Valid @RequestBody AssignReviewerRequest request,
            Authentication auth
    ) {
        return ResponseEntity.ok(
                reviewService.assignReviewer(applicationId, extractUserId(auth), request.reviewerEmail())
        );
    }

    @PutMapping("/applications/{applicationId}/assessment")
    public ResponseEntity<ReviewWorkspaceResponse.AssessmentDetail> saveAssessment(
            @PathVariable UUID applicationId,
            @Valid @RequestBody ReviewAssessmentRequest request,
            Authentication auth
    ) {
        return ResponseEntity.ok(
                reviewService.saveAssessment(applicationId, extractUserId(auth), isAdmin(auth), request)
        );
    }

    @PostMapping("/applications/{applicationId}/decision")
    public ResponseEntity<ApiResponse> finalizeDecision(
            @PathVariable UUID applicationId,
            @Valid @RequestBody ReviewDecisionRequest request,
            Authentication auth
    ) {
        reviewService.finalizeDecision(applicationId, extractUserId(auth), request);
        return ResponseEntity.ok(new ApiResponse("ok", "Решение по заявке сохранено."));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

    private boolean isAdmin(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }
}
