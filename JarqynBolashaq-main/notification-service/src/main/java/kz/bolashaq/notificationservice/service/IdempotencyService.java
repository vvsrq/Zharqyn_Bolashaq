package kz.bolashaq.notificationservice.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class IdempotencyService {

    private static final Duration TTL = Duration.ofHours(24);

    private final StringRedisTemplate redisTemplate;

    /**
     * Returns true if this eventId was already processed (duplicate).
     * Atomically marks as processed on first call via SET NX.
     */
    public boolean isDuplicate(UUID eventId) {
        if (eventId == null) return false;
        String key = "notif:dedup:" + eventId;
        try {
            Boolean wasAbsent = redisTemplate.opsForValue().setIfAbsent(key, "1", TTL);
            // wasAbsent=false → key existed → это дубликат
            return Boolean.FALSE.equals(wasAbsent);
        } catch (Exception e) {
            // Redis недоступен — пропускаем дедупликацию, лучше доставить дважды, чем потерять
            log.warn("Redis недоступен для дедупликации eventId={}: {}", eventId, e.getMessage());
            return false;
        }
    }
}
