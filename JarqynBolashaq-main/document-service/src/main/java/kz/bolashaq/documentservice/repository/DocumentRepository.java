package kz.bolashaq.documentservice.repository;

import kz.bolashaq.documentservice.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DocumentRepository extends JpaRepository<Document, UUID> {

    List<Document> findByApplicationIdOrderByUploadedAtDesc(UUID applicationId);

    Optional<Document> findByIdAndApplicationId(UUID id, UUID applicationId);
}
