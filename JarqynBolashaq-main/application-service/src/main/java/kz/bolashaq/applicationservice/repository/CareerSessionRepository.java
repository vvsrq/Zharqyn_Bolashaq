package kz.bolashaq.applicationservice.repository;

import kz.bolashaq.applicationservice.entity.CareerSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

public interface CareerSessionRepository extends JpaRepository<CareerSession, UUID> {

    Optional<CareerSession> findByIdAndUserIdAndExpiresAtAfter(
            UUID id, UUID userId, LocalDateTime now);
}
