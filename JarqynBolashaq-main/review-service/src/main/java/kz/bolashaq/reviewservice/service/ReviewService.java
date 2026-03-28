package kz.bolashaq.reviewservice.service;

import kz.bolashaq.reviewservice.dto.*;
import kz.bolashaq.reviewservice.entity.*;
import kz.bolashaq.reviewservice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ApplicationRepository applicationRepository;
    private final DocumentRepository documentRepository;
    private final UserRepository userRepository;
    private final ReviewAssignmentRepository reviewAssignmentRepository;
    private final ReviewAssessmentRepository reviewAssessmentRepository;
    private final AiAnalysisClient aiAnalysisClient;

    @Transactional(readOnly = true)
    public List<ReviewApplicationListItem> getMyAssignments(UUID reviewerId) {
        return reviewAssignmentRepository.findByReviewerIdOrderByAssignedAtDesc(reviewerId)
                .stream()
                .map(assignment -> {
                    Application application = findApplicationDetailed(assignment.getApplicationId());
                    ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(assignment.getApplicationId())
                            .orElse(null);
                    return ReviewApplicationListItem.from(assignment, application, assessment);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public ReviewWorkspaceResponse getWorkspace(UUID applicationId, UUID currentUserId, boolean isAdmin) {
        Application application = findApplicationDetailed(applicationId);
        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId).orElse(null);
        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId).orElse(null);
        List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId);
        String reviewerEmail = assignment == null
                ? null
                : userRepository.findById(assignment.getReviewerId()).map(User::getEmail).orElse(null);
        ReviewWorkspaceResponse.AiAnalysisDetail aiAnalysis = aiAnalysisClient.getAnalysis(applicationId);

        return ReviewWorkspaceResponse.from(application, documents, assignment, reviewerEmail, assessment, aiAnalysis);
    }

    @Transactional
    public ReviewAssignmentResponse assignReviewer(UUID applicationId, UUID adminId, String reviewerEmail) {
        Application application = findApplicationDetailed(applicationId);
        ensureAssignable(application);

        User reviewer = userRepository.findByEmail(reviewerEmail)
                .orElseThrow(() -> new RuntimeException("Reviewer не найден: " + reviewerEmail));

        if (Boolean.FALSE.equals(reviewer.getIsActive())) {
            throw new RuntimeException("Reviewer не активирован");
        }

        boolean hasReviewerRole = reviewer.getRoles().stream()
                .anyMatch(role -> "ROLE_REVIEWER".equals(role.getName()));
        if (!hasReviewerRole) {
            throw new RuntimeException("Пользователь не имеет роль ROLE_REVIEWER");
        }

        ReviewAssessment existingAssessment = reviewAssessmentRepository.findByApplicationId(applicationId).orElse(null);
        if (existingAssessment != null && !existingAssessment.getReviewerId().equals(reviewer.getId())) {
            throw new RuntimeException("Нельзя переназначить reviewer после сохранения assessment");
        }

        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId)
                .orElseGet(() -> ReviewAssignment.builder().applicationId(applicationId).build());

        assignment.setReviewerId(reviewer.getId());
        assignment.setAssignedBy(adminId);
        assignment.setAssignedAt(LocalDateTime.now());
        ReviewAssignment savedAssignment = reviewAssignmentRepository.save(assignment);

        if (application.getStatus() == ApplicationStatus.SUBMITTED
                || application.getStatus() == ApplicationStatus.ENT_VERIFIED) {
            application.setStatus(ApplicationStatus.UNDER_REVIEW);
            applicationRepository.save(application);
        }

        return ReviewAssignmentResponse.from(savedAssignment, reviewer.getEmail());
    }

    @Transactional
    public ReviewWorkspaceResponse.AssessmentDetail saveAssessment(
            UUID applicationId,
            UUID currentUserId,
            boolean isAdmin,
            ReviewAssessmentRequest request
    ) {
        Application application = findApplicationDetailed(applicationId);
        ensureAssessmentAllowed(application);

        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new RuntimeException("Сначала назначьте reviewer на заявку"));

        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);
        ensureUniqueCriteria(request.scores());

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId)
                .orElseGet(() -> ReviewAssessment.builder()
                        .applicationId(applicationId)
                        .reviewerId(assignment.getReviewerId())
                        .build());

        assessment.setReviewerId(assignment.getReviewerId());
        assessment.setRecommendation(request.recommendation());
        assessment.setJustification(request.justification().trim());
        assessment.setAiOverrideNote(normalize(request.aiOverrideNote()));
        assessment.getScores().clear();

        for (ReviewAssessmentRequest.CriterionScoreInput scoreInput : request.scores()) {
            assessment.getScores().add(ReviewScore.builder()
                    .assessment(assessment)
                    .criterionCode(scoreInput.criterionCode().trim())
                    .score(scoreInput.score())
                    .note(normalize(scoreInput.note()))
                    .build());
        }

        ReviewAssessment savedAssessment = reviewAssessmentRepository.save(assessment);

        if (application.getStatus() == ApplicationStatus.SUBMITTED) {
            application.setStatus(ApplicationStatus.UNDER_REVIEW);
            applicationRepository.save(application);
        }

        return ReviewWorkspaceResponse.AssessmentDetail.from(savedAssessment);
    }

    @Transactional
    public void finalizeDecision(UUID applicationId, UUID adminId, ReviewDecisionRequest request) {
        Application application = findApplicationDetailed(applicationId);
        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new RuntimeException("Нельзя принять решение без assessment"));
        List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId);
        ReviewWorkspaceResponse.DocumentSummary documentSummary = ReviewWorkspaceResponse.DocumentSummary.from(documents);

        validateDecisionStatus(request.status());
        validateDecisionAgainstDocuments(request.status(), documentSummary);

        if ((request.status() == ApplicationStatus.REJECTED
                || request.status() == ApplicationStatus.WAITING_DOCUMENTS)
                && normalize(request.comment()) == null) {
            throw new RuntimeException("Для статусов REJECTED и WAITING_DOCUMENTS нужен комментарий");
        }

        application.setStatus(request.status());
        application.setComment(normalize(request.comment()));
        applicationRepository.save(application);

        assessment.setFinalStatus(request.status());
        assessment.setFinalComment(normalize(request.comment()));
        assessment.setDecidedBy(adminId);
        assessment.setDecidedAt(LocalDateTime.now());
        reviewAssessmentRepository.save(assessment);
    }

    private Application findApplicationDetailed(UUID applicationId) {
        return applicationRepository.findDetailedById(applicationId)
                .orElseThrow(() -> new RuntimeException("Заявка не найдена: " + applicationId));
    }

    private void ensureWorkspaceAccess(
            UUID applicationId,
            UUID currentUserId,
            boolean isAdmin,
            ReviewAssignment assignment
    ) {
        if (isAdmin) {
            return;
        }
        if (assignment == null || !assignment.getReviewerId().equals(currentUserId)) {
            throw new RuntimeException("Нет доступа к review workspace для заявки: " + applicationId);
        }
    }

    private void ensureAssignable(Application application) {
        if (application.getStatus() == ApplicationStatus.DRAFT) {
            throw new RuntimeException("Нельзя назначить reviewer на черновик");
        }
        if (application.getStatus() == ApplicationStatus.APPROVED
                || application.getStatus() == ApplicationStatus.REJECTED) {
            throw new RuntimeException("Заявка уже финализирована");
        }
    }

    private void ensureAssessmentAllowed(Application application) {
        if (application.getStatus() == ApplicationStatus.DRAFT) {
            throw new RuntimeException("Черновик нельзя отправить на review");
        }
        if (application.getStatus() == ApplicationStatus.APPROVED
                || application.getStatus() == ApplicationStatus.REJECTED) {
            throw new RuntimeException("Финализированную заявку нельзя редактировать в review");
        }
    }

    private void validateDecisionStatus(ApplicationStatus status) {
        if (status != ApplicationStatus.ENT_VERIFIED
                && status != ApplicationStatus.UNDER_REVIEW
                && status != ApplicationStatus.APPROVED
                && status != ApplicationStatus.REJECTED
                && status != ApplicationStatus.WAITING_DOCUMENTS) {
            throw new RuntimeException("Недопустимый статус для решения review-service: " + status);
        }
    }

    private void validateDecisionAgainstDocuments(
            ApplicationStatus status,
            ReviewWorkspaceResponse.DocumentSummary documentSummary
    ) {
        if (status == ApplicationStatus.APPROVED && !documentSummary.canApprove()) {
            if (documentSummary.totalDocuments() == 0) {
                throw new RuntimeException("Нельзя одобрить заявку без загруженных документов");
            }
            throw new RuntimeException(
                    "Нельзя одобрить заявку, пока не все документы подтверждены reviewer. " +
                            "Approved: " + documentSummary.approvedDocuments() +
                            ", pending: " + documentSummary.pendingDocuments() +
                            ", rejected: " + documentSummary.rejectedDocuments()
            );
        }

        if (status == ApplicationStatus.WAITING_DOCUMENTS && !documentSummary.shouldRequestDocuments()) {
            throw new RuntimeException(
                    "Статус WAITING_DOCUMENTS допустим только если есть отсутствующие, pending или rejected документы"
            );
        }
    }

    private void ensureUniqueCriteria(List<ReviewAssessmentRequest.CriterionScoreInput> scores) {
        Set<String> uniqueCriteria = new HashSet<>();
        for (ReviewAssessmentRequest.CriterionScoreInput score : scores) {
            String normalized = score.criterionCode().trim().toLowerCase();
            if (!uniqueCriteria.add(normalized)) {
                throw new RuntimeException("Критерии не должны дублироваться: " + score.criterionCode());
            }
        }
    }

    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
