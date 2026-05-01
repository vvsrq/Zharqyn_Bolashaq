package kz.bolashaq.reviewservice.service;

import kz.bolashaq.reviewservice.entity.ReviewAssignment;
import kz.bolashaq.reviewservice.repository.ReviewAssessmentRepository;
import kz.bolashaq.reviewservice.repository.ReviewAssignmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Раз в час проходит по review_assignments старше N дней без assessment
 * и помечает их в Redis как overdue. Фронт-очередь ревьюера и админ-страница
 * читают этот set чтобы подсветить заявки.
 *
 * Хранится как Redis SET (`overdue_assignments`) — простой формат,
 * быстрая проверка `SISMEMBER`. TTL не ставим: следующий тик переписывает.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReviewSlaScheduler {

    private static final String REDIS_OVERDUE_KEY = "overdue_assignments";

    private final ReviewAssignmentRepository assignmentRepository;
    private final ReviewAssessmentRepository assessmentRepository;
    private final StringRedisTemplate redisTemplate;

    @Value("${app.review.sla-days:5}")
    private int slaDays;

    @Scheduled(fixedRateString = "${app.review.sla-check-interval-ms:3600000}",
            initialDelay = 30_000)
    public void markOverdueAssignments() {
        LocalDateTime threshold = LocalDateTime.now().minusDays(slaDays);
        List<ReviewAssignment> all = assignmentRepository.findAll();

        Set<String> overdueIds = all.stream()
                .filter(a -> a.getAssignedAt() != null && a.getAssignedAt().isBefore(threshold))
                .filter(a -> !assessmentRepository.findByApplicationId(a.getApplicationId()).isPresent())
                .map(a -> a.getId().toString())
                .collect(Collectors.toSet());

        // Перезаписываем set: удаляем старый, кладём новый
        redisTemplate.delete(REDIS_OVERDUE_KEY);
        if (!overdueIds.isEmpty()) {
            redisTemplate.opsForSet().add(REDIS_OVERDUE_KEY, overdueIds.toArray(new String[0]));
        }

        log.info("SLA check: {} просроченных назначений (порог {} дней)", overdueIds.size(), slaDays);
    }

    /** Утилита для других сервисов / endpoint'ов внутри review-service. */
    public boolean isOverdue(UUID assignmentId) {
        Boolean member = redisTemplate.opsForSet().isMember(REDIS_OVERDUE_KEY, assignmentId.toString());
        return Boolean.TRUE.equals(member);
    }
}
