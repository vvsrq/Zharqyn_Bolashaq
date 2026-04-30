package kz.bolashaq.documentservice.service;

import kz.bolashaq.documentservice.dto.ApiResponse;
import kz.bolashaq.documentservice.dto.DocumentResponse;
import kz.bolashaq.documentservice.dto.DocumentUploadRequest;
import kz.bolashaq.documentservice.dto.DocumentVerificationRequest;
import kz.bolashaq.documentservice.entity.Application;
import kz.bolashaq.documentservice.entity.Document;
import kz.bolashaq.documentservice.entity.enums.DocumentVerificationStatus;
import kz.bolashaq.documentservice.repository.ApplicationRepository;
import kz.bolashaq.documentservice.repository.DocumentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final ApplicationRepository applicationRepository;
    private final JdbcTemplate jdbcTemplate;
    private final MinioDocumentStorageService documentStorageService;

    @Transactional
    public DocumentResponse addDocument(UUID applicationId, UUID userId, boolean isAdmin, DocumentUploadRequest req) {
        Application app = findAndCheckApplicantMutationAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        validateAchievementLink(applicationId, req.getType(), req.getAchievementId());

        Document doc = Document.builder()
                .applicationId(applicationId)
                .achievementId(req.getAchievementId())
                .type(req.getType())
                .fileName(req.getFileName())
                .url(req.getUrl())
                .uploadedAt(LocalDateTime.now())
                .build();

        return DocumentResponse.from(documentRepository.save(doc));
    }

    @Transactional
    public DocumentResponse uploadDocument(
            UUID applicationId,
            UUID userId,
            boolean isAdmin,
            MultipartFile file,
            String typeValue,
            String achievementIdValue
    ) {
        Application app = findAndCheckApplicantMutationAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Файл обязателен");
        }

        kz.bolashaq.documentservice.entity.enums.DocumentType type = parseType(typeValue);
        UUID achievementId = parseAchievementId(achievementIdValue);
        validateAchievementLink(applicationId, type, achievementId);

        Document doc = Document.builder()
                .applicationId(applicationId)
                .achievementId(achievementId)
                .type(type)
                .fileName(documentStorageService.sanitizeFileName(file.getOriginalFilename()))
                .url("pending")
                .uploadedAt(LocalDateTime.now())
                .build();

        Document saved = documentRepository.save(doc);
        documentStorageService.store(applicationId, saved.getId(), saved.getFileName(), file);
        saved.setUrl(buildDownloadUrl(applicationId, saved.getId()));

        return DocumentResponse.from(documentRepository.save(saved));
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> getDocuments(UUID applicationId, UUID userId, boolean isAdmin, boolean isReviewer) {
        findAndCheckReadAccess(applicationId, userId, isAdmin, isReviewer);
        return documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId)
                .stream().map(DocumentResponse::from).toList();
    }

    @Transactional
    public ApiResponse deleteDocument(UUID applicationId, UUID documentId, UUID userId, boolean isAdmin) {
        Application app = findAndCheckApplicantMutationAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));
        documentRepository.delete(doc);
        documentStorageService.deleteIfExists(applicationId, documentId, doc.getFileName());
        return new ApiResponse("ok", "Документ удалён");
    }

    @Transactional(readOnly = true)
    public DocumentDownload downloadDocument(
            UUID applicationId,
            UUID documentId,
            UUID userId,
            boolean isAdmin,
            boolean isReviewer
    ) {
        findAndCheckReadAccess(applicationId, userId, isAdmin, isReviewer);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));

        MinioDocumentStorageService.StoredFile storedFile = documentStorageService.load(applicationId, documentId, doc.getFileName());
        return new DocumentDownload(doc.getFileName(), storedFile.resource(), storedFile.contentType());
    }

    @Transactional
    public DocumentResponse verifyDocument(
            UUID applicationId,
            UUID documentId,
            UUID currentUserId,
            boolean isAdmin,
            boolean isReviewer,
            DocumentVerificationRequest request
    ) {
        findAndCheckReviewAccess(applicationId, currentUserId, isAdmin, isReviewer);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));

        DocumentVerificationStatus status = request.getStatus();
        String reviewComment = normalize(request.getReviewComment());

        if (status == DocumentVerificationStatus.REJECTED && reviewComment == null) {
            throw new IllegalArgumentException("Для отклонения документа нужен комментарий reviewer");
        }

        doc.setVerificationStatus(status);
        if (status == DocumentVerificationStatus.PENDING) {
            doc.setReviewComment(null);
            doc.setReviewedBy(null);
            doc.setReviewedAt(null);
        } else {
            doc.setReviewComment(reviewComment);
            doc.setReviewedBy(currentUserId);
            doc.setReviewedAt(LocalDateTime.now());
        }

        return DocumentResponse.from(documentRepository.save(doc));
    }

    public boolean hasAdminRole(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    public boolean hasReviewerRole(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_REVIEWER".equals(authority.getAuthority()));
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private Application findAndCheckApplicantMutationAccess(UUID applicationId, UUID userId, boolean isAdmin) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));
        if (!isAdmin && !app.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Нет доступа к этой заявке");
        }
        return app;
    }

    private Application findAndCheckReadAccess(
            UUID applicationId,
            UUID userId,
            boolean isAdmin,
            boolean isReviewer
    ) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));

        if (isAdmin || app.getUserId().equals(userId)) {
            return app;
        }

        if (isReviewer && isAssignedReviewer(applicationId, userId)) {
            return app;
        }

        throw new IllegalArgumentException("Нет доступа к этой заявке");
    }

    private void findAndCheckReviewAccess(
            UUID applicationId,
            UUID userId,
            boolean isAdmin,
            boolean isReviewer
    ) {
        applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));

        if (isAdmin) {
            return;
        }

        if (isReviewer && isAssignedReviewer(applicationId, userId)) {
            return;
        }

        throw new IllegalArgumentException("Только назначенный reviewer или admin может верифицировать документы");
    }

    private void requireEditable(Application app) {
        String status = app.getStatus();
        if (!"DRAFT".equals(status) && !"WAITING_DOCUMENTS".equals(status)) {
            throw new IllegalArgumentException(
                    "Добавление документов недоступно. Статус заявки: " + status);
        }
    }

    private String buildDownloadUrl(UUID applicationId, UUID documentId) {
        return "/api/v1/applications/" + applicationId + "/documents/" + documentId + "/download";
    }

    private kz.bolashaq.documentservice.entity.enums.DocumentType parseType(String typeValue) {
        if (typeValue == null || typeValue.isBlank()) {
            throw new IllegalArgumentException("Тип документа обязателен");
        }
        try {
            return kz.bolashaq.documentservice.entity.enums.DocumentType.valueOf(typeValue.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Неверный тип документа: " + typeValue);
        }
    }

    private UUID parseAchievementId(String achievementIdValue) {
        if (achievementIdValue == null || achievementIdValue.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(achievementIdValue.trim());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Неверный achievementId: " + achievementIdValue);
        }
    }

    private void validateAchievementLink(
            UUID applicationId,
            kz.bolashaq.documentservice.entity.enums.DocumentType type,
            UUID achievementId
    ) {
        if (type == kz.bolashaq.documentservice.entity.enums.DocumentType.ACHIEVEMENT_EVIDENCE && achievementId == null) {
            throw new IllegalArgumentException("Для подтверждающего документа нужно указать achievementId");
        }

        if (type != kz.bolashaq.documentservice.entity.enums.DocumentType.ACHIEVEMENT_EVIDENCE && achievementId != null) {
            throw new IllegalArgumentException("achievementId можно указывать только для документов типа ACHIEVEMENT_EVIDENCE");
        }

        if (achievementId != null && !achievementBelongsToApplication(applicationId, achievementId)) {
            throw new IllegalArgumentException("Указанное достижение не принадлежит этой заявке");
        }
    }

    private boolean achievementBelongsToApplication(UUID applicationId, UUID achievementId) {
        try {
            Boolean exists = jdbcTemplate.queryForObject(
                    "select exists(select 1 from achievements where id = ? and application_id = ?)",
                    Boolean.class,
                    achievementId,
                    applicationId
            );
            return Boolean.TRUE.equals(exists);
        } catch (DataAccessException ex) {
            throw new IllegalStateException(
                    "Не удалось проверить достижение. Убедитесь, что application-service запущен и миграции применены.",
                    ex
            );
        }
    }

    private boolean isAssignedReviewer(UUID applicationId, UUID userId) {
        try {
            Boolean assigned = jdbcTemplate.queryForObject(
                    "select exists(select 1 from review_assignments where application_id = ? and reviewer_id = ?)",
                    Boolean.class,
                    applicationId,
                    userId
            );
            return Boolean.TRUE.equals(assigned);
        } catch (DataAccessException ex) {
            throw new IllegalStateException(
                    "Не удалось проверить назначение reviewer. Убедитесь, что review-service запущен и миграции применены.",
                    ex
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

    public record DocumentDownload(String fileName, Resource resource, String contentType) {
    }
}
