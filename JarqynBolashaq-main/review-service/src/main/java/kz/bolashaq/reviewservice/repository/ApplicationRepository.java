package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.Application;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {

    @EntityGraph(attributePaths = {"personalData", "education", "preferences"})
    @Query("select a from Application a where a.id = :id")
    Optional<Application> findDetailedById(@Param("id") UUID id);

    @Query(
            value = """
                    SELECT a.id
                    FROM applications a
                    LEFT JOIN review_assignments ra ON ra.application_id = a.id
                    LEFT JOIN personal_data pd ON pd.application_id = a.id
                    WHERE a.status = 'SUBMITTED'
                      AND ra.id IS NULL
                      AND (CAST(:region AS varchar) IS NULL OR pd.region_of_residence = :region)
                    ORDER BY a.submitted_at ASC NULLS LAST
                    LIMIT 1
                    FOR UPDATE OF a SKIP LOCKED
                    """,
            nativeQuery = true
    )
    Optional<UUID> claimNextSubmitted(@Param("region") String region);
}
