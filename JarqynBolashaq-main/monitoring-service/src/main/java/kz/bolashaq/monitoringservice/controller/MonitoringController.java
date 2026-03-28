package kz.bolashaq.monitoringservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import kz.bolashaq.monitoringservice.dto.*;
import kz.bolashaq.monitoringservice.entity.ComplianceStatus;
import kz.bolashaq.monitoringservice.entity.RecipientMonitoringStatus;
import kz.bolashaq.monitoringservice.service.MonitoringService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/monitoring")
@RequiredArgsConstructor
@Tag(name = "Monitoring", description = "Мониторинг получателей гранта")
@SecurityRequirement(name = "Bearer Authentication")
public class MonitoringController {

    private final MonitoringService monitoringService;

    @Operation(summary = "Активировать мониторинг для одобренной заявки")
    @PostMapping("/applications/{applicationId}/activate")
    public ResponseEntity<MonitoringRecipientResponse> activate(
            @PathVariable UUID applicationId,
            @Valid @RequestBody ActivateMonitoringRecipientRequest request,
            Authentication auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                monitoringService.activateRecipient(
                        applicationId,
                        extractUserId(auth),
                        isAdmin(auth),
                        request
                )
        );
    }

    @Operation(summary = "Получить карточку мониторинга по заявке")
    @GetMapping("/applications/{applicationId}")
    public ResponseEntity<MonitoringRecipientResponse> getRecipient(
            @PathVariable UUID applicationId,
            Authentication auth
    ) {
        return ResponseEntity.ok(
                monitoringService.getRecipient(applicationId, isAdmin(auth))
        );
    }

    @Operation(summary = "Список получателей гранта в мониторинге")
    @GetMapping("/recipients")
    public ResponseEntity<List<MonitoringRecipientListItemResponse>> listRecipients(
            @RequestParam(required = false) RecipientMonitoringStatus status,
            @RequestParam(required = false) ComplianceStatus complianceStatus,
            Authentication auth
    ) {
        return ResponseEntity.ok(
                monitoringService.listRecipients(isAdmin(auth), status, complianceStatus)
        );
    }

    @Operation(summary = "Добавить или обновить академический период")
    @PostMapping("/applications/{applicationId}/periods")
    public ResponseEntity<MonitoringRecipientResponse.AcademicPeriodDetail> upsertPeriod(
            @PathVariable UUID applicationId,
            @Valid @RequestBody UpsertAcademicPeriodRequest request,
            Authentication auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                monitoringService.upsertAcademicPeriod(
                        applicationId,
                        extractUserId(auth),
                        isAdmin(auth),
                        request
                )
        );
    }

    @Operation(summary = "Обновить статус мониторингового алерта")
    @PatchMapping("/applications/{applicationId}/alerts/{alertId}")
    public ResponseEntity<MonitoringRecipientResponse.AlertDetail> updateAlert(
            @PathVariable UUID applicationId,
            @PathVariable UUID alertId,
            @Valid @RequestBody UpdateMonitoringAlertRequest request,
            Authentication auth
    ) {
        return ResponseEntity.ok(
                monitoringService.updateAlert(
                        applicationId,
                        alertId,
                        extractUserId(auth),
                        isAdmin(auth),
                        request
                )
        );
    }

    @Operation(summary = "Краткая сводка по мониторингу")
    @GetMapping("/dashboard/summary")
    public ResponseEntity<MonitoringDashboardResponse> getDashboardSummary(Authentication auth) {
        return ResponseEntity.ok(monitoringService.getDashboardSummary(isAdmin(auth)));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }

    private boolean isAdmin(Authentication auth) {
        return monitoringService.hasAdminRole(auth);
    }
}
