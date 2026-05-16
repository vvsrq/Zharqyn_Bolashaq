package kz.bolashaq.authservice.controller;

import jakarta.servlet.http.HttpServletRequest;
import kz.bolashaq.authservice.dto.TelegramLinkConsumeResponse;
import kz.bolashaq.authservice.dto.TelegramLinkResponse;
import kz.bolashaq.authservice.service.TelegramLinkService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;

@Slf4j
@RestController
@RequiredArgsConstructor
public class TelegramLinkController {

    private final TelegramLinkService telegramLinkService;

    @Value("${app.internal-secret:}")
    private String internalSecret;

    /**
     * Авторизованный пользователь генерирует одноразовый токен и получает
     * ссылку на бота: t.me/<bot>?start=<token>. Просто открыть в браузере.
     */
    @PostMapping("/api/v1/users/telegram/issue-link")
    public ResponseEntity<TelegramLinkResponse> issueLink(Principal principal) {
        return ResponseEntity.ok(telegramLinkService.issueLink(principal.getName()));
    }

    /**
     * Сервисный endpoint для Telegram-бота: бот отправляет сюда токен,
     * полученный из /start <token>, и в ответ получает userId+email,
     * чтобы сохранить связку у себя в Redis. Токен «сжигается» сразу.
     *
     * Защищён shared-secret'ом (X-Internal-Secret), не JWT — поэтому путь
     * добавлен в permitAll() и в gateway openApiEndpoints.
     */
    @GetMapping("/api/v1/internal/telegram/consume-token")
    public ResponseEntity<TelegramLinkConsumeResponse> consumeToken(
            @RequestParam("token") String token,
            HttpServletRequest request
    ) {
        String incomingSecret = request.getHeader("X-Internal-Secret");
        if (internalSecret == null || internalSecret.isBlank() || !internalSecret.equals(incomingSecret)) {
            log.warn("Telegram consume-token: bad or missing X-Internal-Secret");
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }

        return telegramLinkService.consume(token)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }
}
