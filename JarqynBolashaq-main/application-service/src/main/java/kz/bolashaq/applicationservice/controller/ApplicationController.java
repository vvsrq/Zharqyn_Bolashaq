package kz.bolashaq.applicationservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.applicationservice.dto.*;
import kz.bolashaq.applicationservice.service.ApplicationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/applications")
@RequiredArgsConstructor
@Tag(name = "Applications", description = "Управление заявками абитуриентов")
@SecurityRequirement(name = "Bearer Authentication")
public class ApplicationController {

    private final ApplicationService applicationService;

    @Operation(summary = "Создать черновик заявки")
    @PostMapping
    public ResponseEntity<ApplicationSummaryResponse> createDraft(Authentication auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(applicationService.createDraft(extractUserId(auth), extractEmail(auth)));
    }

    @Operation(summary = "Список моих заявок")
    @GetMapping("/me")
    public ResponseEntity<List<ApplicationSummaryResponse>> getMyApplications(Authentication auth) {
        return ResponseEntity.ok(applicationService.getMyApplications(extractUserId(auth)));
    }

    @Operation(summary = "Получить заявку целиком")
    @GetMapping("/{id}")
    public ResponseEntity<ApplicationResponse> getApplication(
            @PathVariable UUID id, Authentication auth) {
        return ResponseEntity.ok(applicationService.getApplicationById(id, extractUserId(auth)));
    }

    @Operation(summary = "Обновить личные данные (шаг 1)")
    @PatchMapping("/{id}/personal")
    public ResponseEntity<ApplicationResponse> updatePersonal(
            @PathVariable UUID id,
            @Valid @RequestBody PersonalDataRequest request,
            Authentication auth) {
        return ResponseEntity.ok(applicationService.updatePersonal(id, extractUserId(auth), request));
    }

    @Operation(summary = "Обновить образование и данные ЕНТ (шаг 2)")
    @PatchMapping("/{id}/education")
    public ResponseEntity<ApplicationResponse> updateEducation(
            @PathVariable UUID id,
            @Valid @RequestBody EducationRequest request,
            Authentication auth) {
        return ResponseEntity.ok(applicationService.updateEducation(id, extractUserId(auth), request));
    }

    @Operation(summary = "Выбор направлений до 4 приоритетов (шаг 3)")
    @PatchMapping("/{id}/preferences")
    public ResponseEntity<ApplicationResponse> updatePreferences(
            @PathVariable UUID id,
            @Valid @RequestBody PreferencesRequest request,
            Authentication auth) {
        return ResponseEntity.ok(applicationService.updatePreferences(id, extractUserId(auth), request));
    }

    @Operation(summary = "Обновить достижения абитуриента")
    @PatchMapping("/{id}/achievements")
    public ResponseEntity<ApplicationResponse> updateAchievements(
            @PathVariable UUID id,
            @Valid @RequestBody AchievementsRequest request,
            Authentication auth) {
        return ResponseEntity.ok(applicationService.updateAchievements(id, extractUserId(auth), request));
    }

    @Operation(summary = "Обновить эссе и мотивационное письмо")
    @PatchMapping("/{id}/narrative")
    public ResponseEntity<ApplicationResponse> updateNarrative(
            @PathVariable UUID id,
            @Valid @RequestBody NarrativeRequest request,
            Authentication auth) {
        return ResponseEntity.ok(applicationService.updateNarrative(id, extractUserId(auth), request));
    }

    @Operation(summary = "Финальная подача заявки")
    @PostMapping("/{id}/submit")
    public ResponseEntity<ApplicationResponse> submit(
            @PathVariable UUID id, Authentication auth) {
        return ResponseEntity.ok(applicationService.submitApplication(id, extractUserId(auth)));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

    private String extractEmail(Authentication auth) {
        Object credentials = auth.getCredentials();
        return credentials != null ? credentials.toString() : auth.getName();
    }
}
