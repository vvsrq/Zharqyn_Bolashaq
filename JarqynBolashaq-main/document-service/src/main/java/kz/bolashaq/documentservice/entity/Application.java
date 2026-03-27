package kz.bolashaq.documentservice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

/**
 * Минимальная проекция таблицы applications — только для проверки владельца.
 * Схема создаётся и принадлежит application-service.
 */
@Entity
@Table(name = "applications")
@Getter
@Setter
public class Application {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "status", nullable = false)
    private String status;
}
