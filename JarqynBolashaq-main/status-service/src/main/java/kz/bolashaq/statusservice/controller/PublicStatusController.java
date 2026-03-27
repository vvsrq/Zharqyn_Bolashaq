package kz.bolashaq.statusservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Pattern;
import kz.bolashaq.statusservice.dto.ApplicationStatusResponse;
import kz.bolashaq.statusservice.service.StatusService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
@Validated
@Tag(name = "Public Status", description = "Публичная проверка статуса (лендинг, без авторизации)")
public class PublicStatusController {

    private final StatusService statusService;

    @Operation(summary = "Проверить статус заявки по ИИН")
    @GetMapping("/application-status")
    public ResponseEntity<ApplicationStatusResponse> getStatusByIin(
            @RequestParam
            @Pattern(regexp = "^[0-9]{12}$", message = "ИИН должен содержать 12 цифр")
            String iin) {
        return ResponseEntity.ok(statusService.getStatusByIin(iin));
    }
}
