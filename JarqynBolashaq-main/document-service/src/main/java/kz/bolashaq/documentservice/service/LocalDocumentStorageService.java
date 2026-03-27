package kz.bolashaq.documentservice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class LocalDocumentStorageService {

    private final Path storageRoot;

    public LocalDocumentStorageService(
            @Value("${app.documents.storage-path:uploads/documents}") String storagePath
    ) {
        this.storageRoot = Path.of(storagePath).toAbsolutePath().normalize();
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

        Path applicationDir = resolveApplicationDir(applicationId);
        String storedFileName = documentId + "--" + sanitizeFileName(fileName);

        try {
            Files.createDirectories(applicationDir);
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, applicationDir.resolve(storedFileName), StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось сохранить файл", e);
        }
    }

    public StoredFile load(UUID applicationId, UUID documentId) {
        Path filePath = resolveStoredFile(applicationId, documentId);
        try {
            Resource resource = new UrlResource(filePath.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new IllegalArgumentException("Файл документа не найден");
            }

            String contentType = Files.probeContentType(filePath);
            return new StoredFile(resource, contentType != null ? contentType : "application/octet-stream");
        } catch (MalformedURLException e) {
            throw new IllegalStateException("Не удалось открыть файл документа", e);
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось определить тип файла", e);
        }
    }

    public void deleteIfExists(UUID applicationId, UUID documentId) {
        try {
            Path filePath = findStoredFile(applicationId, documentId);
            if (filePath != null) {
                Files.deleteIfExists(filePath);
            }
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось удалить файл документа", e);
        }
    }

    private Path resolveApplicationDir(UUID applicationId) {
        return storageRoot.resolve(applicationId.toString()).normalize();
    }

    private Path resolveStoredFile(UUID applicationId, UUID documentId) {
        Path filePath = findStoredFile(applicationId, documentId);
        if (filePath == null) {
            throw new IllegalArgumentException("Файл документа не найден");
        }
        return filePath;
    }

    private Path findStoredFile(UUID applicationId, UUID documentId) {
        Path applicationDir = resolveApplicationDir(applicationId);
        if (!Files.exists(applicationDir)) {
            return null;
        }

        String prefix = documentId + "--";
        try (Stream<Path> files = Files.list(applicationDir)) {
            return files
                    .filter(Files::isRegularFile)
                    .filter(path -> path.getFileName().toString().startsWith(prefix))
                    .sorted(Comparator.comparing(Path::toString))
                    .findFirst()
                    .orElse(null);
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось получить файл документа", e);
        }
    }

    public record StoredFile(Resource resource, String contentType) {
    }
}
