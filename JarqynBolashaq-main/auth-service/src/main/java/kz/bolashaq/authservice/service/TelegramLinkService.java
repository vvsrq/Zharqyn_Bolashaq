package kz.bolashaq.authservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.authservice.dto.TelegramLinkConsumeResponse;
import kz.bolashaq.authservice.dto.TelegramLinkResponse;
import kz.bolashaq.authservice.entity.User;
import kz.bolashaq.authservice.exception.BusinessException;
import kz.bolashaq.authservice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

/**
 * Выписывает одноразовый токен для привязки Telegram-аккаунта к пользователю
 * платформы. Сторонится в Redis с TTL — Telegram-бот забирает токен через
 * /internal/telegram/consume-token и сохраняет связку tg_chat_id ↔ user_id у себя.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TelegramLinkService {

    private static final String REDIS_PREFIX = "tg_link_token:";

    private final UserRepository userRepository;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    @Value("${app.telegram.bot-username:}")
    private String botUsername;

    @Value("${app.telegram.link-ttl-seconds:600}")
    private long ttlSeconds;

    public TelegramLinkResponse issueLink(String email) {
        if (botUsername == null || botUsername.isBlank()) {
            throw new BusinessException(
                    "Telegram-бот не сконфигурирован: не задан app.telegram.bot-username");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BusinessException("Пользователь не найден"));

        String token = UUID.randomUUID().toString().replace("-", "");
        String payload;
        try {
            payload = objectMapper.writeValueAsString(
                    new TelegramLinkConsumeResponse(user.getId().toString(), user.getEmail()));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Не удалось сериализовать telegram link payload", ex);
        }

        String key = REDIS_PREFIX + token;
        redisTemplate.opsForValue().set(key, payload, Duration.ofSeconds(ttlSeconds));

        String url = "https://t.me/" + botUsername + "?start=" + token;
        log.info("Issued telegram link token for {} key={} TTL={}s", email, key, ttlSeconds);
        return new TelegramLinkResponse(token, url, ttlSeconds);
    }

    public Optional<TelegramLinkConsumeResponse> consume(String token) {
        if (token == null || token.isBlank()) {
            log.warn("Telegram consume: empty token");
            return Optional.empty();
        }
        String key = REDIS_PREFIX + token;
        String json = redisTemplate.opsForValue().get(key);
        if (json == null) {
            // Если бот в одной среде, а фронт/Redis — в другой, ключ будет отсутствовать.
            // Логируем явно, чтобы было понятно почему 404.
            log.warn("Telegram consume: token not found in Redis (key={}). "
                    + "Возможные причины: токен истёк (TTL={}s), уже использован, "
                    + "или бот ходит в другую среду чем та, что выписала токен.",
                    key, ttlSeconds);
            return Optional.empty();
        }
        // одноразовый — удаляем сразу, даже если десериализация упадёт
        redisTemplate.delete(key);

        try {
            return Optional.of(objectMapper.readValue(json, TelegramLinkConsumeResponse.class));
        } catch (Exception ex) {
            log.warn("Не удалось распарсить telegram link payload для токена {}: {}", token, ex.getMessage());
            return Optional.empty();
        }
    }
}
