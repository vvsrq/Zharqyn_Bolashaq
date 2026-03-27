package kz.bolashaq.adminservice.controller;

import jakarta.validation.Valid;
import kz.bolashaq.adminservice.dto.*;
import kz.bolashaq.adminservice.entity.ApplicationStatus;
import kz.bolashaq.adminservice.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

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
            @Valid @RequestBody UpdateStatusRequest request
    ) {
        adminService.updateStatus(id, request.status());
        return ResponseEntity.ok(new ApiResponse("ok", "Статус заявки обновлён."));
    }

    @PostMapping("/applications/{id}/comment")
    public ResponseEntity<ApiResponse> addComment(
            @PathVariable UUID id,
            @Valid @RequestBody AddCommentRequest request
    ) {
        adminService.addComment(id, request.comment());
        return ResponseEntity.ok(new ApiResponse("ok", "Комментарий добавлен."));
    }

    // ─── User management ──────────────────────────────────────────────────────

    @PostMapping("/users/role")
    public ResponseEntity<ApiResponse> assignRole(@Valid @RequestBody AssignRoleRequest request) {
        adminService.assignRole(request.email(), request.roleName());
        return ResponseEntity.ok(new ApiResponse("ok",
                "Роль " + request.roleName() + " выдана пользователю " + request.email()));
    }
}
