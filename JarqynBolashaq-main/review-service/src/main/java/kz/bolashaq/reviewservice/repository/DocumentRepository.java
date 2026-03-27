package kz.bolashaq.reviewservice.repository;

import kz.bolashaq.reviewservice.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DocumentRepository extends JpaRepository<Document, UUID> {
    List<Document> findByApplicationIdOrderByUploadedAtDesc(UUID applicationId);
}
