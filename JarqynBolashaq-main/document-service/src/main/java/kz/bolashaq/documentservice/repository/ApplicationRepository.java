package kz.bolashaq.documentservice.repository;

import kz.bolashaq.documentservice.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {
}
