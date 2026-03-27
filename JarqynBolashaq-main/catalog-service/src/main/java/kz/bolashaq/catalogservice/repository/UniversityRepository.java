package kz.bolashaq.catalogservice.repository;

import kz.bolashaq.catalogservice.entity.University;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface UniversityRepository extends JpaRepository<University, UUID> {

    List<University> findByRegionIgnoreCase(String region);

    @Query("SELECT DISTINCT u.region FROM University u WHERE u.region IS NOT NULL ORDER BY u.region")
    List<String> findDistinctRegions();
}
