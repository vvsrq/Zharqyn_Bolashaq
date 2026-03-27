package kz.bolashaq.statusservice.entity;

import jakarta.persistence.*;
import kz.bolashaq.statusservice.entity.enums.ApplicationStatus;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Read-only проекция таблицы applications.
 * Схема принадлежит application-service. Этот сервис только читает.
 */
@Entity
@Table(name = "applications")
@Getter
public class Application {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "iin", length = 12)
    private String iin;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private ApplicationStatus status;

    @Column(name = "current_step")
    private String currentStep;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "comment", columnDefinition = "TEXT")
    private String comment;
}
