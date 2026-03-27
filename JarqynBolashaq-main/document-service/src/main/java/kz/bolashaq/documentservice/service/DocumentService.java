package kz.bolashaq.documentservice.service;

import kz.bolashaq.documentservice.dto.ApiResponse;
import kz.bolashaq.documentservice.dto.DocumentResponse;
import kz.bolashaq.documentservice.dto.DocumentUploadRequest;
import kz.bolashaq.documentservice.entity.Application;
import kz.bolashaq.documentservice.entity.Document;
import kz.bolashaq.documentservice.repository.ApplicationRepository;
import kz.bolashaq.documentservice.repository.DocumentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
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
    private final LocalDocumentStorageService localDocumentStorageService;

    @Transactional
    public DocumentResponse addDocument(UUID applicationId, UUID userId, boolean isAdmin, DocumentUploadRequest req) {
        Application app = findAndCheckAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        Document doc = Document.builder()
                .applicationId(applicationId)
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
            String typeValue
    ) {
        Application app = findAndCheckAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Файл обязателен");
        }

        Document doc = Document.builder()
                .applicationId(applicationId)
                .type(parseType(typeValue))
                .fileName(localDocumentStorageService.sanitizeFileName(file.getOriginalFilename()))
                .url("pending")
                .uploadedAt(LocalDateTime.now())
                .build();

        Document saved = documentRepository.save(doc);
        localDocumentStorageService.store(applicationId, saved.getId(), saved.getFileName(), file);
        saved.setUrl(buildDownloadUrl(applicationId, saved.getId()));

        return DocumentResponse.from(documentRepository.save(saved));
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> getDocuments(UUID applicationId, UUID userId, boolean isAdmin) {
        findAndCheckAccess(applicationId, userId, isAdmin);
        return documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId)
                .stream().map(DocumentResponse::from).toList();
    }

    @Transactional
    public ApiResponse deleteDocument(UUID applicationId, UUID documentId, UUID userId, boolean isAdmin) {
        Application app = findAndCheckAccess(applicationId, userId, isAdmin);
        requireEditable(app);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));
        documentRepository.delete(doc);
        localDocumentStorageService.deleteIfExists(applicationId, documentId);
        return new ApiResponse("ok", "Документ удалён");
    }

    @Transactional(readOnly = true)
    public DocumentDownload downloadDocument(UUID applicationId, UUID documentId, UUID userId, boolean isAdmin) {
        findAndCheckAccess(applicationId, userId, isAdmin);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));

        LocalDocumentStorageService.StoredFile storedFile = localDocumentStorageService.load(applicationId, documentId);
        return new DocumentDownload(doc.getFileName(), storedFile.resource(), storedFile.contentType());
    }

    public boolean hasAdminRole(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private Application findAndCheckAccess(UUID applicationId, UUID userId, boolean isAdmin) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));
        if (!isAdmin && !app.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Нет доступа к этой заявке");
        }
        return app;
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

    public record DocumentDownload(String fileName, Resource resource, String contentType) {
    }
}
