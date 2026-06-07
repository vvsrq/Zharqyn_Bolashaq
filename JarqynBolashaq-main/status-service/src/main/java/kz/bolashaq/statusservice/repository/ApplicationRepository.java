package kz.bolashaq.statusservice.repository;

import kz.bolashaq.statusservice.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    Optional<Application> findFirstByIinOrderByCreatedAtDesc(String iin);
}
