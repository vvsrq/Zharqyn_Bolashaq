package kz.bolashaq.documentservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.documentservice.dto.ApiResponse;
import kz.bolashaq.documentservice.dto.DocumentResponse;
import kz.bolashaq.documentservice.dto.DocumentUploadRequest;
import kz.bolashaq.documentservice.service.DocumentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/documents")
@RequiredArgsConstructor
@Tag(name = "Documents", description = "Документы заявки абитуриента")
@SecurityRequirement(name = "Bearer Authentication")
public class DocumentController {

    private final DocumentService documentService;

    @Operation(summary = "Загрузить документ к заявке")
    @PostMapping
    public ResponseEntity<DocumentResponse> upload(
            @PathVariable UUID applicationId,
            @Valid @RequestBody DocumentUploadRequest request,
            Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.addDocument(applicationId, extractUserId(auth), request));
    }

    @Operation(summary = "Список документов заявки")
    @GetMapping
    public ResponseEntity<List<DocumentResponse>> list(
            @PathVariable UUID applicationId,
            Authentication auth) {
        return ResponseEntity.ok(
                documentService.getDocuments(applicationId, extractUserId(auth)));
    }

    @Operation(summary = "Удалить документ из заявки")
    @DeleteMapping("/{documentId}")
    public ResponseEntity<ApiResponse> delete(
            @PathVariable UUID applicationId,
            @PathVariable UUID documentId,
            Authentication auth) {
        return ResponseEntity.ok(
                documentService.deleteDocument(applicationId, documentId, extractUserId(auth)));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }
}
