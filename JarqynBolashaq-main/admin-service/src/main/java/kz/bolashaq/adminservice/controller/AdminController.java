package kz.bolashaq.adminservice.controller;

import jakarta.validation.Valid;
import kz.bolashaq.adminservice.dto.*;
import kz.bolashaq.adminservice.entity.ApplicationStatus;
import kz.bolashaq.adminservice.service.AdminPanelService;
import kz.bolashaq.adminservice.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final AdminPanelService adminPanelService;

    // ─── Applications ─────────────────────────────────────────────────────────

    @GetMapping("/applications")
    public ResponseEntity<PageResponse<AdminApplicationListItem>> listApplications(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo
    ) {
        return ResponseEntity.ok(
                adminService.getApplications(search, status, dateFrom, dateTo, page, limit)
        );
    }

    @GetMapping("/applications/{id}")
    public ResponseEntity<AdminApplicationDetailResponse> getApplication(@PathVariable UUID id) {
        return ResponseEntity.ok(adminService.getApplicationById(id));
    }

    @PatchMapping("/applications/{id}/status")
    public ResponseEntity<ApiResponse> updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStatusRequest request,
            Authentication auth
    ) {
        adminService.updateStatus(id, request.status(), request.comment(), extractUserId(auth));
        return ResponseEntity.ok(new ApiResponse("ok", "Статус заявки обновлён."));
    }

    @PostMapping("/applications/{id}/comment")
    public ResponseEntity<ApiResponse> addComment(
            @PathVariable UUID id,
            @Valid @RequestBody AddCommentRequest request,
            Authentication auth
    ) {
        adminService.addComment(id, request.comment(), extractUserId(auth));
        return ResponseEntity.ok(new ApiResponse("ok", "Комментарий добавлен."));
    }

    // ─── Panel decision + analytics ───────────────────────────────────────────

    @GetMapping("/panel/recommendations")
    public ResponseEntity<List<PanelRecommendationItem>> getRecommendations(
            @RequestParam(required = false) String cycleId,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) UUID programId
    ) {
        return ResponseEntity.ok(adminPanelService.getRecommendations(region, programId));
    }

    @PostMapping("/panel/finalize")
    public ResponseEntity<ApiResponse> finalize(
            @Valid @RequestBody PanelFinalizeRequest request,
            Authentication auth
    ) {
        adminPanelService.finalize(request, extractUserId(auth));
        return ResponseEntity.ok(new ApiResponse("ok", "Решения зафиксированы."));
    }

    @GetMapping("/analytics")
    public ResponseEntity<AnalyticsResponse> getAnalytics() {
        return ResponseEntity.ok(adminPanelService.getAnalytics());
    }

    // ─── User management ──────────────────────────────────────────────────────

    @PostMapping("/users/role")
    public ResponseEntity<ApiResponse> assignRole(@Valid @RequestBody AssignRoleRequest request) {
        adminService.assignRole(request.email(), request.roleName());
        return ResponseEntity.ok(new ApiResponse("ok",
                "Роль " + request.roleName() + " выдана пользователю " + request.email()));
    }

    private UUID extractUserId(Authentication auth) {
        return UUID.fromString(auth.getName());
    }
}
