package kz.bolashaq.reviewservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Локальный кэш ответа AI-сервиса по заявке. Один снапшот на заявку.
 * Полная JSON-структура хранится в `payload` как текст и десериализуется в сервисе —
 * чтобы не тащить hibernate-types для JSONB ради одной таблицы.
 */
@Entity
@Table(name = "review_ai_snapshots")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiAnalysisSnapshot {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "application_id", nullable = false, unique = true)
    private UUID applicationId;

    @Column(name = "status", nullable = false, length = 50)
    private String status;

    @Column(name = "ai_score")
    private Integer aiScore;

    @Column(name = "tier", length = 20)
    private String tier;

    @Column(name = "model_version", length = 100)
    private String modelVersion;

    @Column(name = "generated_at")
    private OffsetDateTime generatedAt;

    @Column(name = "fetched_at", nullable = false)
    @Builder.Default
    private LocalDateTime fetchedAt = LocalDateTime.now();

    /**
     * Полная сериализованная AnalysisData (Jackson JSON).
     * При status != SUCCESS может быть null.
     */
    @Column(name = "payload", columnDefinition = "TEXT")
    private String payload;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;
}
