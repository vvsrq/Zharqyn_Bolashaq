package kz.bolashaq.documentservice.service;

import kz.bolashaq.documentservice.dto.ApiResponse;
import kz.bolashaq.documentservice.dto.DocumentResponse;
import kz.bolashaq.documentservice.dto.DocumentUploadRequest;
import kz.bolashaq.documentservice.entity.Application;
import kz.bolashaq.documentservice.entity.Document;
import kz.bolashaq.documentservice.repository.ApplicationRepository;
import kz.bolashaq.documentservice.repository.DocumentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final ApplicationRepository applicationRepository;

    @Transactional
    public DocumentResponse addDocument(UUID applicationId, UUID userId, DocumentUploadRequest req) {
        Application app = findAndCheckOwner(applicationId, userId);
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

    @Transactional(readOnly = true)
    public List<DocumentResponse> getDocuments(UUID applicationId, UUID userId) {
        findAndCheckOwner(applicationId, userId);
        return documentRepository.findByApplicationIdOrderByUploadedAtDesc(applicationId)
                .stream().map(DocumentResponse::from).toList();
    }

    @Transactional
    public ApiResponse deleteDocument(UUID applicationId, UUID documentId, UUID userId) {
        Application app = findAndCheckOwner(applicationId, userId);
        requireEditable(app);

        Document doc = documentRepository.findByIdAndApplicationId(documentId, applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Документ не найден"));
        documentRepository.delete(doc);
        return new ApiResponse("ok", "Документ удалён");
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private Application findAndCheckOwner(UUID applicationId, UUID userId) {
        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));
        if (!app.getUserId().equals(userId)) {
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
}
