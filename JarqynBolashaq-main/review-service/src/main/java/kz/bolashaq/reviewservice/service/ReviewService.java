package kz.bolashaq.reviewservice.service;

import kz.bolashaq.reviewservice.dto.*;
import kz.bolashaq.reviewservice.entity.*;
import kz.bolashaq.reviewservice.exception.BusinessException;
import kz.bolashaq.reviewservice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ApplicationRepository applicationRepository;
    private final DocumentRepository documentRepository;
    private final UserRepository userRepository;
    private final ReviewAssignmentRepository reviewAssignmentRepository;
    private final ReviewAssessmentRepository reviewAssessmentRepository;
    private final AiAnalysisSnapshotService aiAnalysisSnapshotService;
    private final ApplicationEventPublisher applicationEventPublisher;
    private final ReviewSlaScheduler reviewSlaScheduler;

    @Transactional(readOnly = true)
    public List<ReviewQueueItem> getQueue(
            UUID reviewerId,
            String region,
            String aiTier,
            Boolean hasAllDocs,
            ApplicationStatus status
    ) {
        ApplicationStatus targetStatus = status == null ? ApplicationStatus.UNDER_REVIEW : status;

        List<ReviewQueueItem> items = reviewAssignmentRepository
                .findByReviewerIdOrderByAssignedAtDesc(reviewerId).stream()
                .map(assignment -> buildQueueItem(assignment, targetStatus))
                .filter(item -> item != null)
                .filter(item -> region == null || region.equalsIgnoreCase(item.region()))
                .filter(item -> aiTier == null || aiTier.equalsIgnoreCase(item.aiTier()))
                .filter(item -> hasAllDocs == null || hasAllDocs.equals(item.documentsAllVerified()))
                .sorted((a, b) -> Integer.compare(b.priority(), a.priority()))
                .toList();

        return items;
    }

    private ReviewQueueItem buildQueueItem(ReviewAssignment assignment, ApplicationStatus targetStatus) {
        Application application = applicationRepository.findDetailedById(assignment.getApplicationId()).orElse(null);
        if (application == null || application.getStatus() != targetStatus) {
            return null;
        }

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(application.getId()).orElse(null);
        Integer aiScore = assessment != null && assessment.getAiScore() != null
                ? assessment.getAiScore()
                : fetchAiScoreSnapshot(application.getId());

        String aiTier = computeTier(aiScore);

        List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(application.getId());
        ReviewWorkspaceResponse.DocumentSummary docs = ReviewWorkspaceResponse.DocumentSummary.from(documents);
        String docsProgress = docs.approvedDocuments() + "/" + docs.totalDocuments();

        long days = application.getSubmittedAt() == null
                ? 0
                : java.time.temporal.ChronoUnit.DAYS.between(application.getSubmittedAt(), java.time.LocalDateTime.now());

        boolean overdue = reviewSlaScheduler.isOverdue(assignment.getId());

        int aiScoreValue = aiScore == null ? 0 : aiScore;
        int priority = aiScoreValue
                + (int) (days * 5)
                + (docs.canApprove() ? 10 : 0)
                + (overdue ? -50 : 0);

        return new ReviewQueueItem(
                application.getId(),
                maskName(application.getPersonalData()),
                application.getPersonalData() == null ? null : application.getPersonalData().getRegionOfResidence(),
                application.getEducation() == null ? null : application.getEducation().getGpa(),
                application.getEducation() == null ? null : application.getEducation().getEntScore(),
                aiScore,
                aiTier,
                docsProgress,
                docs.canApprove(),
                days,
                overdue,
                priority
        );
    }

    private static String computeTier(Integer aiScore) {
        if (aiScore == null) return null;
        if (aiScore >= 80) return "STRONG";
        if (aiScore >= 50) return "MEDIUM";
        return "WEAK";
    }

    private static String maskName(PersonalData personalData) {
        if (personalData == null) return null;
        String first = initial(personalData.getFirstName());
        String last = initial(personalData.getLastName());
        if (first.isEmpty() && last.isEmpty()) return null;
        return (last + " " + first).trim();
    }

    private static String initial(String name) {
        if (name == null || name.isBlank()) return "";
        return name.trim().substring(0, 1).toUpperCase() + ".";
    }

    @Transactional(readOnly = true)
    public List<ReviewApplicationListItem> getMyAssignments(UUID reviewerId) {
        return reviewAssignmentRepository.findByReviewerIdOrderByAssignedAtDesc(reviewerId)
                .stream()
                .map(assignment -> {
                    Application application = findApplicationDetailed(assignment.getApplicationId());
                    ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(assignment.getApplicationId())
                            .orElse(null);
                    // Подтягиваем документы + AI-снапшот, чтобы UI очереди не показывал «0/0» и «Нет данных ИИ».
                    List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(assignment.getApplicationId());
                    Integer aiScoreSnapshot = aiAnalysisSnapshotService.scoreFor(assignment.getApplicationId());
                    return ReviewApplicationListItem.from(assignment, application, assessment, documents, aiScoreSnapshot);
                })
                .toList();
    }

    @Transactional
    public ReviewWorkspaceResponse getWorkspace(UUID applicationId, UUID currentUserId, boolean isAdmin) {
        Application application = findApplicationDetailed(applicationId);
        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId).orElse(null);
        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId).orElse(null);
        List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId);
        String reviewerEmail = assignment == null
                ? null
                : userRepository.findById(assignment.getReviewerId()).map(User::getEmail).orElse(null);
        // Снапшот сохранён локально. Если его ещё нет — один раз сходим в AI-сервис
        // и закэшируем; все следующие открытия workspace будут читать из БД.
        ReviewWorkspaceResponse.AiAnalysisDetail aiAnalysis =
                aiAnalysisSnapshotService.getOrAutoFetch(applicationId);

        announceAiAnalysisIfReady(applicationId, assignment, aiAnalysis, currentUserId);

        return ReviewWorkspaceResponse.from(application, documents, assignment, reviewerEmail, assessment, aiAnalysis);
    }

    @Transactional
    public ReviewWorkspaceResponse refreshAiAnalysis(UUID applicationId, UUID currentUserId, boolean isAdmin) {
        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId).orElse(null);
        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);
        aiAnalysisSnapshotService.refresh(applicationId);
        return getWorkspace(applicationId, currentUserId, isAdmin);
    }

    private void announceAiAnalysisIfReady(
            UUID applicationId,
            ReviewAssignment assignment,
            ReviewWorkspaceResponse.AiAnalysisDetail aiAnalysis,
            UUID currentUserId
    ) {
        if (assignment == null || assignment.getAiEventPublishedAt() != null) {
            return;
        }
        if (aiAnalysis == null || !"SUCCESS".equalsIgnoreCase(aiAnalysis.status())) {
            return;
        }

        java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
        if (aiAnalysis.analysisData() != null) {
            if (aiAnalysis.analysisData().score() != null) payload.put("aiScore", aiAnalysis.analysisData().score());
            if (aiAnalysis.analysisData().tier() != null) payload.put("aiTier", aiAnalysis.analysisData().tier());
        }
        if (aiAnalysis.modelVersion() != null) payload.put("modelVersion", aiAnalysis.modelVersion());

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(applicationId)
                .eventType(ApplicationEventType.AI_ANALYSIS_COMPLETED)
                .actorId(currentUserId)
                .actorRole("REVIEW_SERVICE")
                .payload(payload)
                .build());

        assignment.setAiEventPublishedAt(LocalDateTime.now());
        reviewAssignmentRepository.save(assignment);
    }

    @Transactional
    public Optional<ReviewWorkspaceResponse> takeNext(UUID reviewerId, TakeNextRequest request) {
        String region = request == null || request.filters() == null ? null : request.filters().region();
        Optional<UUID> claimed = applicationRepository.claimNextSubmitted(region);
        if (claimed.isEmpty()) {
            return Optional.empty();
        }
        UUID applicationId = claimed.get();

        ReviewAssignment assignment = ReviewAssignment.builder()
                .applicationId(applicationId)
                .reviewerId(reviewerId)
                .assignedBy(reviewerId)
                .assignedAt(LocalDateTime.now())
                .build();
        reviewAssignmentRepository.save(assignment);

        Application application = applicationRepository.findDetailedById(applicationId).orElseThrow();
        if (application.getStatus() == ApplicationStatus.SUBMITTED
                || application.getStatus() == ApplicationStatus.ENT_VERIFIED) {
            application.setStatus(ApplicationStatus.UNDER_REVIEW);
            applicationRepository.save(application);
        }

        return Optional.of(getWorkspace(applicationId, reviewerId, false));
    }

    @Transactional
    public ReviewAssignmentResponse assignReviewer(UUID applicationId, UUID adminId, boolean isAdmin, String reviewerEmail) {
        Application application = findApplicationDetailed(applicationId);
        ensureAssignable(application);

        User reviewer = userRepository.findByEmail(reviewerEmail)
                .orElseThrow(() -> new BusinessException("Reviewer не найден: " + reviewerEmail));

        if (Boolean.FALSE.equals(reviewer.getIsActive())) {
            throw new BusinessException("Reviewer не активирован");
        }

        boolean hasReviewerRole = reviewer.getRoles().stream()
                .anyMatch(role -> "ROLE_REVIEWER".equals(role.getName()));
        boolean adminAssigningSelf = isAdmin && reviewer.getId().equals(adminId);
        if (!hasReviewerRole && !adminAssigningSelf) {
            throw new BusinessException("Пользователь не имеет роль ROLE_REVIEWER");
        }

        ReviewAssessment existingAssessment = reviewAssessmentRepository.findByApplicationId(applicationId).orElse(null);
        if (existingAssessment != null
                && !existingAssessment.getReviewerId().equals(reviewer.getId())
                && !isAdmin) {
            throw new BusinessException("Нельзя переназначить reviewer после сохранения assessment");
        }
        if (existingAssessment != null && !existingAssessment.getReviewerId().equals(reviewer.getId())) {
            existingAssessment.setReviewerId(reviewer.getId());
            reviewAssessmentRepository.save(existingAssessment);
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
                .orElseThrow(() -> new BusinessException("Сначала назначьте reviewer на заявку"));

        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);
        validateJustification(request.justification());
        validateScores(request.scores());

        int totalScore = computeTotalScore(request.scores());
        Integer aiScore = fetchAiScoreSnapshot(applicationId);

        if (request.recommendation() == ReviewRecommendation.APPROVE) {
            ensureCanApprove(applicationId);
            ensureAiOverrideNoteIfNeeded(totalScore, aiScore, request.aiOverrideNote());
        }

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId)
                .orElseGet(() -> ReviewAssessment.builder()
                        .applicationId(applicationId)
                        .reviewerId(assignment.getReviewerId())
                        .build());

        assessment.setReviewerId(assignment.getReviewerId());
        assessment.setRecommendation(request.recommendation());
        assessment.setJustification(request.justification().trim());
        assessment.setAiOverrideNote(normalize(request.aiOverrideNote()));
        assessment.setTotalScore(totalScore);
        assessment.setAiScore(aiScore);

        java.util.Map<CriterionCode, ReviewScore> existingByCode = new java.util.EnumMap<>(CriterionCode.class);
        for (ReviewScore existing : assessment.getScores()) {
            existingByCode.put(existing.getCriterionCode(), existing);
        }
        java.util.Set<CriterionCode> incomingCodes = EnumSet.noneOf(CriterionCode.class);
        for (ReviewAssessmentRequest.CriterionScoreInput scoreInput : request.scores()) {
            incomingCodes.add(scoreInput.criterionCode());
            ReviewScore existing = existingByCode.get(scoreInput.criterionCode());
            if (existing != null) {
                existing.setScore(scoreInput.score());
                existing.setNote(normalize(scoreInput.note()));
            } else {
                assessment.getScores().add(ReviewScore.builder()
                        .assessment(assessment)
                        .criterionCode(scoreInput.criterionCode())
                        .score(scoreInput.score())
                        .note(normalize(scoreInput.note()))
                        .build());
            }
        }
        assessment.getScores().removeIf(score -> !incomingCodes.contains(score.getCriterionCode()));

        ReviewAssessment savedAssessment = reviewAssessmentRepository.save(assessment);

        if (application.getStatus() == ApplicationStatus.SUBMITTED) {
            application.setStatus(ApplicationStatus.UNDER_REVIEW);
            applicationRepository.save(application);
        }

        return ReviewWorkspaceResponse.AssessmentDetail.from(savedAssessment);
    }

    @Transactional
    public void publishRecommendation(UUID applicationId, UUID currentUserId, boolean isAdmin) {
        ReviewAssignment assignment = reviewAssignmentRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new BusinessException("Сначала назначьте reviewer на заявку"));
        ensureWorkspaceAccess(applicationId, currentUserId, isAdmin, assignment);

        ReviewAssessment assessment = reviewAssessmentRepository.findByApplicationId(applicationId)
                .orElseThrow(() -> new BusinessException("Сначала сохраните assessment"));

        if (assessment.getRecommendation() == null) {
            throw new BusinessException("Recommendation не выставлен в assessment");
        }

        Integer total = assessment.getTotalScore();
        Integer ai = assessment.getAiScore();
        boolean aiOverrideUsed = total != null && ai != null && Math.abs(total - ai) > 20;

        java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("recommendation", assessment.getRecommendation().name());
        if (total != null) payload.put("totalScore", total);
        if (ai != null) payload.put("aiScore", ai);
        payload.put("aiOverrideUsed", aiOverrideUsed);

        applicationEventPublisher.publish(ApplicationEvent.builder()
                .applicationId(applicationId)
                .eventType(ApplicationEventType.RECOMMENDATION_GIVEN)
                .actorId(currentUserId)
                .actorRole("REVIEWER")
                .payload(payload)
                .build());
    }

    private Application findApplicationDetailed(UUID applicationId) {
        return applicationRepository.findDetailedById(applicationId)
                .orElseThrow(() -> new BusinessException("Заявка не найдена: " + applicationId));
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
            throw new BusinessException("Нет доступа к review workspace для заявки: " + applicationId);
        }
    }

    private void ensureAssignable(Application application) {
        if (application.getStatus() == ApplicationStatus.DRAFT) {
            throw new BusinessException("Нельзя назначить reviewer на черновик");
        }
        if (application.getStatus() == ApplicationStatus.APPROVED
                || application.getStatus() == ApplicationStatus.REJECTED) {
            throw new BusinessException("Заявка уже финализирована");
        }
    }

    private void ensureAssessmentAllowed(Application application) {
        if (application.getStatus() == ApplicationStatus.DRAFT) {
            throw new BusinessException("Черновик нельзя отправить на review");
        }
        if (application.getStatus() == ApplicationStatus.APPROVED
                || application.getStatus() == ApplicationStatus.REJECTED) {
            throw new BusinessException("Финализированную заявку нельзя редактировать в review");
        }
    }

    private void validateJustification(String justification) {
        if (justification == null || justification.trim().isEmpty()) {
            throw new BusinessException("Justification обязателен");
        }
    }

    private void validateScores(List<ReviewAssessmentRequest.CriterionScoreInput> scores) {
        if (scores.size() != CriterionCode.values().length) {
            throw new BusinessException(
                    "Нужно ровно " + CriterionCode.values().length + " критериев, передано: " + scores.size()
            );
        }

        EnumSet<CriterionCode> seen = EnumSet.noneOf(CriterionCode.class);
        for (ReviewAssessmentRequest.CriterionScoreInput input : scores) {
            CriterionCode code = input.criterionCode();
            if (!seen.add(code)) {
                throw new BusinessException("Критерий дублируется: " + code);
            }
            int score = input.score() == null ? -1 : input.score();
            if (score < 0 || score > code.getMaxScore()) {
                throw new BusinessException(
                        "Оценка для " + code + " должна быть в диапазоне 0.." + code.getMaxScore() + ", получено " + score
                );
            }
        }

        if (!seen.equals(EnumSet.allOf(CriterionCode.class))) {
            EnumSet<CriterionCode> missing = EnumSet.allOf(CriterionCode.class);
            missing.removeAll(seen);
            throw new BusinessException("Не хватает критериев: " + missing);
        }
    }

    private int computeTotalScore(List<ReviewAssessmentRequest.CriterionScoreInput> scores) {
        return scores.stream().mapToInt(ReviewAssessmentRequest.CriterionScoreInput::score).sum();
    }

    private Integer fetchAiScoreSnapshot(UUID applicationId) {
        // Читаем из локального снапшота — никаких HTTP в AI-сервис.
        // Если reviewer ещё ни разу не открывал заявку (снапшота нет), score останется null —
        // это нормально, он подтянется при следующем открытии workspace.
        return aiAnalysisSnapshotService.scoreFor(applicationId);
    }

    private void ensureCanApprove(UUID applicationId) {
        List<Document> documents = documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId);
        ReviewWorkspaceResponse.DocumentSummary summary = ReviewWorkspaceResponse.DocumentSummary.from(documents);
        if (!summary.canApprove()) {
            throw new BusinessException("Не все обязательные документы проверены");
        }
    }

    private void ensureAiOverrideNoteIfNeeded(int totalScore, Integer aiScore, String aiOverrideNote) {
        if (aiScore == null) {
            return;
        }
        if (Math.abs(totalScore - aiScore) <= 20) {
            return;
        }
        String note = aiOverrideNote == null ? "" : aiOverrideNote.trim();
        if (note.length() < 20) {
            throw new BusinessException(
                    "Расхождение с AI больше 20 баллов (" + totalScore + " vs " + aiScore +
                            "). Опишите причину в aiOverrideNote (минимум 20 символов)."
            );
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
