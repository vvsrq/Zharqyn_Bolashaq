package kz.bolashaq.applicationservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.applicationservice.dto.ApplicationResponse;
import kz.bolashaq.applicationservice.dto.CareerSessionRequest;
import kz.bolashaq.applicationservice.dto.CareerSessionResponse;
import kz.bolashaq.applicationservice.dto.CareerSessionUpdateRequest;
import kz.bolashaq.applicationservice.dto.FromCareerRequest;
import kz.bolashaq.applicationservice.service.CareerSessionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Career", description = "Профориентация и создание заявки через карьерный тест")
@SecurityRequirement(name = "Bearer Authentication")
public class CareerController {

    private final CareerSessionService careerSessionService;

    @Operation(summary = "Сохранить результат профориентации")
    @PostMapping("/api/v1/career/session")
    public ResponseEntity<CareerSessionResponse> createSession(
            @Valid @RequestBody CareerSessionRequest request,
            Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(careerSessionService.createSession(userId, request));
    }

    @Operation(summary = "Обновить мотивационный черновик профориентации")
    @PatchMapping("/api/v1/career/session/{id}")
    public ResponseEntity<Void> updateSession(
            @PathVariable("id") UUID sessionId,
            @Valid @RequestBody CareerSessionUpdateRequest request,
            Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        careerSessionService.updateSession(userId, sessionId, request);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Создать заявку на основе результата профориентации")
    @PostMapping("/api/v1/applications/from-career")
    public ResponseEntity<ApplicationResponse> createFromCareer(
            @Valid @RequestBody FromCareerRequest request,
            Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        String email = (String) auth.getCredentials();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(careerSessionService.createFromCareer(userId, email, request));
    }
}
