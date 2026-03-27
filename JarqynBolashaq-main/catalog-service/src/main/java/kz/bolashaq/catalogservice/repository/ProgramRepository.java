package kz.bolashaq.catalogservice.repository;

import kz.bolashaq.catalogservice.entity.Program;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ProgramRepository extends JpaRepository<Program, UUID>, JpaSpecificationExecutor<Program> {

    @EntityGraph("program-with-university")
    Page<Program> findAll(Specification<Program> spec, Pageable pageable);

    @EntityGraph("program-with-university")
    @Query("SELECT p FROM Program p WHERE p.id = :id")
    Optional<Program> findByIdWithUniversity(@Param("id") UUID id);

    @Query("SELECT DISTINCT p.degree FROM Program p WHERE p.degree IS NOT NULL ORDER BY p.degree")
    List<String> findDistinctDegrees();

    @Query("SELECT DISTINCT p.entProfile FROM Program p WHERE p.entProfile IS NOT NULL ORDER BY p.entProfile")
    List<String> findDistinctEntProfiles();

    @Query("SELECT p.languages FROM Program p WHERE p.languages IS NOT NULL AND p.languages <> ''")
    List<String> findAllLanguageStrings();

    @Query("SELECT MIN(p.passingScore) FROM Program p WHERE p.passingScore IS NOT NULL")
    Integer findMinPassingScore();

    @Query("SELECT MAX(p.passingScore) FROM Program p WHERE p.passingScore IS NOT NULL")
    Integer findMaxPassingScore();
}
