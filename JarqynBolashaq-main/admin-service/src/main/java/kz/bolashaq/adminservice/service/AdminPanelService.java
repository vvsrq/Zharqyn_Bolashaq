package kz.bolashaq.adminservice.service;

import kz.bolashaq.adminservice.dto.AnalyticsResponse;
import kz.bolashaq.adminservice.dto.ApplicationEvent;
import kz.bolashaq.adminservice.dto.ApplicationEventType;
import kz.bolashaq.adminservice.dto.PanelFinalizeRequest;
import kz.bolashaq.adminservice.dto.PanelRecommendationItem;
import kz.bolashaq.adminservice.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminPanelService {

    private final JdbcTemplate jdbcTemplate;
    private final ApplicationEventPublisher applicationEventPublisher;

    private static final List<String> REJECTION_KEYWORDS = List.of(
            "документ", "оценк", "балл", "мотиваци", "ent", "gpa", "сомнен", "несоответ"
    );

    @Transactional(readOnly = true)
    public List<PanelRecommendationItem> getRecommendations(String region, UUID programId) {
        String sql = """
                SELECT a.id                                AS application_id,
                       trim(both ' ' from coalesce(pd.last_name, '') || ' ' || coalesce(pd.first_name, '')) AS applicant_name,
                       pd.region_of_residence             AS region,
                       pd.social_status                   AS social_status,
                       p.program_id                       AS program_id,
                       prog.program_name                  AS program_name,
                       prog.grant_count                   AS grant_quota,
                       ra.ai_score                        AS ai_score,
                       ra.total_score                     AS reviewer_total_score,
                       ra.recommendation                  AS recommendation,
                       u.email                            AS reviewer_email
                  FROM review_assessments ra
                  JOIN applications a ON a.id = ra.application_id
                  LEFT JOIN personal_data pd ON pd.application_id = a.id
                  LEFT JOIN preferences  p  ON p.application_id = a.id AND p.priority = 1
                  LEFT JOIN programs     prog ON prog.id = p.program_id
                  LEFT JOIN users        u   ON u.id = ra.reviewer_id
                 WHERE (CAST(? AS varchar) IS NULL OR pd.region_of_residence = ?)
                   AND (CAST(? AS uuid)    IS NULL OR p.program_id = ?)
                 ORDER BY prog.program_name ASC NULLS LAST,
                          ra.total_score   DESC NULLS LAST
                """;

        return jdbcTemplate.query(
                sql,
                ps -> {
                    ps.setString(1, region);
                    ps.setString(2, region);
                    if (programId == null) {
                        ps.setObject(3, null);
                        ps.setObject(4, null);
                    } else {
                        ps.setObject(3, programId);
                        ps.setObject(4, programId);
                    }
                },
                (rs, rowNum) -> {
                    Integer ai = (Integer) rs.getObject("ai_score");
                    Integer total = (Integer) rs.getObject("reviewer_total_score");
                    boolean aiOverrideUsed = ai != null && total != null && Math.abs(total - ai) > 20;
                    return new PanelRecommendationItem(
                            (UUID) rs.getObject("application_id"),
                            rs.getString("applicant_name"),
                            rs.getString("region"),
                            (UUID) rs.getObject("program_id"),
                            rs.getString("program_name"),
                            (Integer) rs.getObject("grant_quota"),
                            ai,
                            total,
                            rs.getString("recommendation"),
                            rs.getString("reviewer_email"),
                            aiOverrideUsed,
                            rs.getString("social_status")
                    );
                }
        );
    }

    @Transactional
    public void finalize(PanelFinalizeRequest request, UUID adminId) {
        for (PanelFinalizeRequest.Decision decision : request.decisions()) {
            String currentRecommendation = jdbcTemplate.query(
                    "SELECT recommendation FROM review_assessments WHERE application_id = ?",
                    ps -> ps.setObject(1, decision.applicationId()),
                    rs -> rs.next() ? rs.getString(1) : null
            );
            String comment = decision.comment() == null ? null : decision.comment().trim();

            if ("REJECT".equals(currentRecommendation)
                    && decision.finalStatus().name().equals("APPROVED")) {
                if (comment == null || comment.length() < 20) {
                    throw new BusinessException(
                            "Нельзя одобрить заявку с recommendation=REJECT без override-комментария "
                                    + "(минимум 20 символов): " + decision.applicationId()
                    );
                }
            }

            String fromStatus = jdbcTemplate.query(
                    "SELECT status FROM applications WHERE id = ?",
                    ps -> ps.setObject(1, decision.applicationId()),
                    rs -> rs.next() ? rs.getString(1) : null
            );

            int updatedApp = jdbcTemplate.update(
                    "UPDATE applications SET status = ?, comment = ?, updated_at = NOW() WHERE id = ?",
                    decision.finalStatus().name(), comment, decision.applicationId()
            );
            if (updatedApp == 0) {
                throw new BusinessException("Заявка не найдена: " + decision.applicationId());
            }

            jdbcTemplate.update(
                    """
                            UPDATE review_assessments
                               SET final_status = ?,
                                   final_comment = ?,
                                   decided_by = ?,
                                   decided_at = NOW()
                             WHERE application_id = ?
                            """,
                    decision.finalStatus().name(), comment, adminId, decision.applicationId()
            );

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("finalStatus", decision.finalStatus().name());
            if (currentRecommendation != null) payload.put("recommendation", currentRecommendation);

            applicationEventPublisher.publish(ApplicationEvent.builder()
                    .applicationId(decision.applicationId())
                    .eventType(ApplicationEventType.FINAL_DECISION)
                    .actorId(adminId)
                    .actorRole("ADMIN")
                    .fromStatus(fromStatus)
                    .toStatus(decision.finalStatus().name())
                    .comment(comment)
                    .payload(payload)
                    .occurredAt(Instant.now())
                    .build());
        }
    }

    @Transactional(readOnly = true)
    public AnalyticsResponse getAnalytics() {
        long total = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM applications", Long.class
        );

        Map<String, Long> byStatus = new LinkedHashMap<>();
        jdbcTemplate.query(
                "SELECT status, count(*) AS c FROM applications GROUP BY status",
                rs -> {
                    byStatus.put(rs.getString("status"), rs.getLong("c"));
                }
        );

        long approved = byStatus.getOrDefault("APPROVED", 0L);
        long rejected = byStatus.getOrDefault("REJECTED", 0L);
        double conversionRate = (approved + rejected) == 0
                ? 0.0
                : (double) approved / (approved + rejected);

        Double avgAi = jdbcTemplate.queryForObject(
                "SELECT avg(ai_score)::float8 FROM review_assessments WHERE ai_score IS NOT NULL",
                Double.class
        );
        Double avgReviewer = jdbcTemplate.queryForObject(
                "SELECT avg(total_score)::float8 FROM review_assessments WHERE total_score IS NOT NULL",
                Double.class
        );

        List<AnalyticsResponse.RegionStats> byRegion = jdbcTemplate.query(
                """
                        SELECT pd.region_of_residence                AS region,
                               count(*)                              AS total,
                               sum(case when a.status = 'APPROVED' then 1 else 0 end) AS approved,
                               avg(ra.ai_score)::float8              AS avg_ai,
                               avg(ra.total_score)::float8           AS avg_reviewer
                          FROM applications a
                          LEFT JOIN personal_data pd ON pd.application_id = a.id
                          LEFT JOIN review_assessments ra ON ra.application_id = a.id
                         WHERE pd.region_of_residence IS NOT NULL
                         GROUP BY pd.region_of_residence
                         ORDER BY total DESC
                        """,
                (rs, rowNum) -> new AnalyticsResponse.RegionStats(
                        rs.getString("region"),
                        rs.getLong("total"),
                        rs.getLong("approved"),
                        (Double) rs.getObject("avg_ai"),
                        (Double) rs.getObject("avg_reviewer")
                )
        );

        List<AnalyticsResponse.RejectionKeyword> topRejections = computeRejectionKeywords();

        return new AnalyticsResponse(
                total,
                byStatus,
                conversionRate,
                avgAi,
                avgReviewer,
                byRegion,
                topRejections
        );
    }

    private List<AnalyticsResponse.RejectionKeyword> computeRejectionKeywords() {
        List<String> comments = jdbcTemplate.queryForList(
                """
                        SELECT lower(coalesce(ra.final_comment, a.comment)) AS comment
                          FROM applications a
                          LEFT JOIN review_assessments ra ON ra.application_id = a.id
                         WHERE a.status = 'REJECTED'
                           AND coalesce(ra.final_comment, a.comment) IS NOT NULL
                        """,
                String.class
        );

        Map<String, Long> counts = new LinkedHashMap<>();
        for (String keyword : REJECTION_KEYWORDS) {
            long count = comments.stream().filter(c -> c.contains(keyword)).count();
            if (count > 0) counts.put(keyword, count);
        }

        return counts.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .limit(5)
                .map(e -> new AnalyticsResponse.RejectionKeyword(e.getKey(), e.getValue()))
                .toList();
    }
}
