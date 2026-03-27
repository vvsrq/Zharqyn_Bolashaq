package kz.bolashaq.statusservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import kz.bolashaq.statusservice.dto.ApplicationStatusResponse;
import kz.bolashaq.statusservice.service.StatusService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/applications")
@RequiredArgsConstructor
@Tag(name = "Status", description = "Статус заявки (личный кабинет)")
@SecurityRequirement(name = "Bearer Authentication")
public class StatusController {

    private final StatusService statusService;

    @Operation(summary = "Получить статус заявки по ID (личный кабинет)")
    @GetMapping("/{id}/status")
    public ResponseEntity<ApplicationStatusResponse> getStatus(
            @PathVariable UUID id, Authentication auth) {
        UUID userId = UUID.fromString(auth.getName());
        return ResponseEntity.ok(statusService.getStatusById(id, userId));
    }
}
