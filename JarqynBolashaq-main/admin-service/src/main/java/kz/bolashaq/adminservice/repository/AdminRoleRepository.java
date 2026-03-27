package kz.bolashaq.adminservice.repository;

import kz.bolashaq.adminservice.entity.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AdminRoleRepository extends JpaRepository<Role, Long> {
    Optional<Role> findByName(String name);
}
