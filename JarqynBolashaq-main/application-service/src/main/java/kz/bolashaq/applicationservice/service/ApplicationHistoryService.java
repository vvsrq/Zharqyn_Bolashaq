package kz.bolashaq.applicationservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import kz.bolashaq.applicationservice.dto.ApplicationEventType;
import kz.bolashaq.applicationservice.dto.ApplicationHistoryItem;
import kz.bolashaq.applicationservice.entity.Application;
import kz.bolashaq.applicationservice.entity.ApplicationStatusHistory;
import kz.bolashaq.applicationservice.repository.ApplicationRepository;
import kz.bolashaq.applicationservice.repository.ApplicationStatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ApplicationHistoryService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationStatusHistoryRepository historyRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    /** События, которые НЕ показываем кандидату (USER). */
    private static final Set<ApplicationEventType> HIDDEN_FROM_APPLICANT = EnumSet.of(
            ApplicationEventType.AI_ANALYSIS_COMPLETED,
            ApplicationEventType.RECOMMENDATION_GIVEN,
            ApplicationEventType.REVIEWER_ASSIGNED
    );

    @Transactional(readOnly = true)
    public List<ApplicationHistoryItem> getHistory(UUID applicationId, Authentication auth) {
        UUID currentUserId = UUID.fromString(auth.getName());
        boolean isAdmin = hasRole(auth, "ROLE_ADMIN");
        boolean isReviewer = hasRole(auth, "ROLE_REVIEWER");

        Application app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new IllegalArgumentException("Заявка не найдена: " + applicationId));

        boolean isOwner = app.getUserId().equals(currentUserId);
        boolean isAssignedReviewer = isReviewer && isAssignedReviewer(applicationId, currentUserId);

        if (!isAdmin && !isOwner && !isAssignedReviewer) {
            throw new IllegalArgumentException("Нет доступа к истории этой заявки");
        }

        boolean asApplicant = isOwner && !isAdmin && !isAssignedReviewer;

        List<ApplicationStatusHistory> events =
                historyRepository.findByApplicationIdOrderByOccurredAtDesc(applicationId);

        return events.stream()
                .filter(e -> !asApplicant || !HIDDEN_FROM_APPLICANT.contains(e.getEventType()))
                .map(e -> ApplicationHistoryItem.from(e, parsePayload(e.getPayload(), asApplicant)))
                .toList();
    }

    /** Для кандидата вырезаем чувствительные ключи из payload. */
    private JsonNode parsePayload(String raw, boolean asApplicant) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(raw);
            if (asApplicant && node.isObject()) {
                ((com.fasterxml.jackson.databind.node.ObjectNode) node)
                        .remove(List.of("score", "tier", "reviewerScore", "aiScore",
                                "scores", "reviewerEmail", "reviewerName"));
            }
            return node;
        } catch (Exception e) {
            log.warn("Не удалось распарсить payload истории: {}", e.getMessage());
            return null;
        }
    }

    private boolean hasRole(Authentication auth, String role) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> role.equals(a.getAuthority()));
    }

    private boolean isAssignedReviewer(UUID applicationId, UUID userId) {
        try {
            Boolean assigned = jdbcTemplate.queryForObject(
                    "select exists(select 1 from review_assignments where application_id = ? and reviewer_id = ?)",
                    Boolean.class,
                    applicationId,
                    userId
            );
            return Boolean.TRUE.equals(assigned);
        } catch (DataAccessException ex) {
            // review-service может ещё не выкатиться — значит точно не reviewer.
            return false;
        }
    }
}
