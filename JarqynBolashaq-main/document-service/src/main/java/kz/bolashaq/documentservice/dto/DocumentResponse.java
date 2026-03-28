package kz.bolashaq.documentservice.dto;

import kz.bolashaq.documentservice.entity.Document;
import kz.bolashaq.documentservice.entity.enums.DocumentType;
import kz.bolashaq.documentservice.entity.enums.DocumentVerificationStatus;
import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
public class DocumentResponse {

    private UUID id;
    private UUID achievementId;
    private DocumentType type;
    private String fileName;
    private String url;
    private LocalDateTime uploadedAt;
    private DocumentVerificationStatus verificationStatus;
    private String reviewComment;
    private UUID reviewedBy;
    private LocalDateTime reviewedAt;

    public static DocumentResponse from(Document doc) {
        return DocumentResponse.builder()
                .id(doc.getId())
                .achievementId(doc.getAchievementId())
                .type(doc.getType())
                .fileName(doc.getFileName())
                .url(doc.getUrl())
                .uploadedAt(doc.getUploadedAt())
                .verificationStatus(doc.getVerificationStatus())
                .reviewComment(doc.getReviewComment())
                .reviewedBy(doc.getReviewedBy())
                .reviewedAt(doc.getReviewedAt())
                .build();
    }
}
