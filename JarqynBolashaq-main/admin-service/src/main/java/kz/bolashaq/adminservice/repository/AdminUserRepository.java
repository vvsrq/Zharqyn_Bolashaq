package kz.bolashaq.adminservice.repository;

import kz.bolashaq.adminservice.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface AdminUserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmail(String email);
}
