package kz.bolashaq.documentservice.service;

import io.minio.BucketExistsArgs;
import io.minio.GetObjectArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.errors.ErrorResponseException;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.InputStreamResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.URLConnection;
import java.util.UUID;

@Slf4j
@Service
public class MinioDocumentStorageService {

    private final MinioClient minioClient;
    private final String bucket;

    public MinioDocumentStorageService(
            MinioClient minioClient,
            @Value("${app.minio.bucket}") String bucket
    ) {
        this.minioClient = minioClient;
        this.bucket = bucket;
    }

    @PostConstruct
    void ensureBucketExists() {
        try {
            boolean exists = minioClient.bucketExists(BucketExistsArgs.builder().bucket(bucket).build());
            if (!exists) {
                minioClient.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
                log.info("MinIO bucket '{}' создан", bucket);
            }
        } catch (Exception e) {
            log.warn("Не удалось проверить/создать MinIO bucket '{}': {}", bucket, e.getMessage());
        }
    }

    public String sanitizeFileName(String fileName) {
        String cleaned = StringUtils.cleanPath(fileName == null ? "" : fileName).replace("\\", "/");
        String baseName = cleaned.contains("/") ? cleaned.substring(cleaned.lastIndexOf('/') + 1) : cleaned;
        if (!StringUtils.hasText(baseName)) {
            throw new IllegalArgumentException("Имя файла обязательно");
        }
        return baseName;
    }

    public void store(UUID applicationId, UUID documentId, String fileName, MultipartFile file) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("Файл пустой");
        }

        String objectKey = buildObjectKey(applicationId, documentId, fileName);
        String contentType = resolveContentType(file, fileName);

        try (InputStream inputStream = file.getInputStream()) {
            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(bucket)
                            .object(objectKey)
                            .stream(inputStream, file.getSize(), -1)
                            .contentType(contentType)
                            .build()
            );
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось прочитать загружаемый файл", e);
        } catch (Exception e) {
            throw new IllegalStateException("Не удалось сохранить файл в MinIO", e);
        }
    }

    public StoredFile load(UUID applicationId, UUID documentId, String fileName) {
        String objectKey = buildObjectKey(applicationId, documentId, fileName);
        try {
            InputStream stream = minioClient.getObject(
                    GetObjectArgs.builder()
                            .bucket(bucket)
                            .object(objectKey)
                            .build()
            );
            String contentType = resolveContentTypeByName(fileName);
            return new StoredFile(new InputStreamResource(stream), contentType);
        } catch (ErrorResponseException e) {
            if ("NoSuchKey".equals(e.errorResponse().code())) {
                throw new IllegalArgumentException("Файл документа не найден");
            }
            throw new IllegalStateException("Не удалось получить файл из MinIO", e);
        } catch (Exception e) {
            throw new IllegalStateException("Не удалось получить файл из MinIO", e);
        }
    }

    public void deleteIfExists(UUID applicationId, UUID documentId, String fileName) {
        String objectKey = buildObjectKey(applicationId, documentId, fileName);
        try {
            minioClient.removeObject(
                    RemoveObjectArgs.builder()
                            .bucket(bucket)
                            .object(objectKey)
                            .build()
            );
        } catch (ErrorResponseException e) {
            if ("NoSuchKey".equals(e.errorResponse().code())) {
                return;
            }
            throw new IllegalStateException("Не удалось удалить файл из MinIO", e);
        } catch (Exception e) {
            throw new IllegalStateException("Не удалось удалить файл из MinIO", e);
        }
    }

    private String buildObjectKey(UUID applicationId, UUID documentId, String fileName) {
        return applicationId + "/" + documentId + "--" + sanitizeFileName(fileName);
    }

    private String resolveContentType(MultipartFile file, String fileName) {
        String fromMultipart = file.getContentType();
        if (StringUtils.hasText(fromMultipart) && !"application/octet-stream".equals(fromMultipart)) {
            return fromMultipart;
        }
        return resolveContentTypeByName(fileName);
    }

    private String resolveContentTypeByName(String fileName) {
        String guessed = URLConnection.guessContentTypeFromName(fileName);
        return guessed != null ? guessed : "application/octet-stream";
    }

    public record StoredFile(Resource resource, String contentType) {
    }
}
