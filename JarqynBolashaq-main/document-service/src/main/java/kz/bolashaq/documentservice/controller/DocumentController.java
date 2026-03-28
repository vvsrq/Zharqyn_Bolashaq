package kz.bolashaq.documentservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.documentservice.dto.ApiResponse;
import kz.bolashaq.documentservice.dto.DocumentResponse;
import kz.bolashaq.documentservice.dto.DocumentUploadRequest;
import kz.bolashaq.documentservice.dto.DocumentVerificationRequest;
import kz.bolashaq.documentservice.service.DocumentService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/documents")
@RequiredArgsConstructor
@Tag(name = "Documents", description = "Документы заявки абитуриента")
@SecurityRequirement(name = "Bearer Authentication")
public class DocumentController {

    private final DocumentService documentService;

    @Operation(summary = "Добавить документ к заявке по внешнему URL")
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<DocumentResponse> upload(
            @PathVariable UUID applicationId,
            @Valid @RequestBody DocumentUploadRequest request,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.addDocument(applicationId, extractUserId(auth), isAdmin(auth), request));
    }

    @Operation(summary = "Загрузить файл документа")
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentResponse> uploadFile(
            @PathVariable UUID applicationId,
            @RequestPart("file") MultipartFile file,
            @RequestPart("type") String type,
            @RequestPart(value = "achievementId", required = false) String achievementId,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.uploadDocument(
                        applicationId,
                        extractUserId(auth),
                        isAdmin(auth),
                        file,
                        type,
                        achievementId
                ));
    }

    @Operation(summary = "Список документов заявки")
    @GetMapping
    public ResponseEntity<List<DocumentResponse>> list(
            @PathVariable UUID applicationId,
            Authentication auth) {
        return ResponseEntity.ok(
                documentService.getDocuments(applicationId, extractUserId(auth), isAdmin(auth), isReviewer(auth)));
    }

    @Operation(summary = "Скачать документ")
    @GetMapping("/{documentId}/download")
    public ResponseEntity<Resource> download(
            @PathVariable UUID applicationId,
            @PathVariable UUID documentId,
            Authentication auth) {
        DocumentService.DocumentDownload download = documentService.downloadDocument(
                applicationId,
                documentId,
                extractUserId(auth),
                isAdmin(auth),
                isReviewer(auth)
        );

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(download.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + download.fileName() + "\"")
                .body(download.resource());
    }

    @Operation(summary = "Подтвердить или отклонить документ")
    @PatchMapping("/{documentId}/verification")
    public ResponseEntity<DocumentResponse> verify(
            @PathVariable UUID applicationId,
            @PathVariable UUID documentId,
            @Valid @RequestBody DocumentVerificationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(documentService.verifyDocument(
                applicationId,
                documentId,
                extractUserId(auth),
                isAdmin(auth),
                isReviewer(auth),
                request
        ));
    }

    @Operation(summary = "Удалить документ из заявки")
    @DeleteMapping("/{documentId}")
    public ResponseEntity<ApiResponse> delete(
            @PathVariable UUID applicationId,
            @PathVariable UUID documentId,
            Authentication auth) {
        return ResponseEntity.ok(
                documentService.deleteDocument(applicationId, documentId, extractUserId(auth), isAdmin(auth)));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

    private boolean isAdmin(Authentication auth) {
        return documentService.hasAdminRole(auth);
    }

    private boolean isReviewer(Authentication auth) {
        return documentService.hasReviewerRole(auth);
    }
}
