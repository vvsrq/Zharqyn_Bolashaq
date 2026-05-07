package kz.bolashaq.applicationservice.controller;

import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.repository.ApplicationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

/**
 * Service-to-service endpoints. Защищено shared X-Internal-Secret.
 * Никакого user-context не предполагается; вызывать может только telegram-bot
 * (либо другой микросервис из docker-сети).
 */
@RestController
@RequestMapping("/api/v1/internal")
@RequiredArgsConstructor
@Slf4j
public class InternalController {

    private final ApplicationRepository applicationRepository;

    @Value("${app.internal-secret:}")
    private String internalSecret;

    /**
     * Возвращает владельца заявки (userId + userEmail) по applicationId.
     * Используется telegram-bot consumer: ApplicationEvent несёт только applicationId,
     * а для пуша в Telegram нужен userId, привязанный к chat_id в Redis.
     */
    @GetMapping("/applications/{id}/owner")
    public ResponseEntity<Map<String, String>> getOwner(
            @PathVariable UUID id,
            @RequestHeader(value = "X-Internal-Secret", required = false) String secret
    ) {
        if (internalSecret == null || internalSecret.isBlank() || !internalSecret.equals(secret)) {
            log.warn("Internal endpoint hit with invalid secret for app={}", id);
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "invalid internal secret");
        }
        Application app = applicationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "application not found"));
        return ResponseEntity.ok(Map.of(
                "userId", app.getUserId().toString(),
                "userEmail", app.getUserEmail() == null ? "" : app.getUserEmail()
        ));
    }
}
