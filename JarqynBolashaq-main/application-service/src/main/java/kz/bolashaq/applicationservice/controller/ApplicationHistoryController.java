package kz.bolashaq.applicationservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import kz.bolashaq.applicationservice.dto.ApplicationHistoryItem;
import kz.bolashaq.applicationservice.service.ApplicationHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/applications")
@RequiredArgsConstructor
@Tag(name = "Application History", description = "Timeline событий заявки")
@SecurityRequirement(name = "Bearer Authentication")
public class ApplicationHistoryController {

    private final ApplicationHistoryService historyService;

    @Operation(summary = "Получить timeline событий заявки",
            description = "Кандидат видит фильтрованный набор; админ и назначенный reviewer — всё.")
    @GetMapping("/{id}/history")
    public ResponseEntity<List<ApplicationHistoryItem>> getHistory(
            @PathVariable UUID id,
            Authentication auth) {
        return ResponseEntity.ok(historyService.getHistory(id, auth));
    }
}
