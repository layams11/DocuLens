package com.doculens.storage;

import com.doculens.config.DocuLensProperties;
import com.doculens.exception.StorageException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Local filesystem implementation of DocumentStorageService for development and testing.
 * Strictly confines all reads, writes, and deletes inside the configured root directory.
 */
@Service
@ConditionalOnProperty(prefix = "doculens.storage", name = "provider", havingValue = "local", matchIfMissing = true)
public class LocalDocumentStorageService implements DocumentStorageService {

    private final Path baseDirectory;

    public LocalDocumentStorageService(DocuLensProperties properties) {
        this(Path.of(properties.getStorage().getLocalPath()));
    }

    public LocalDocumentStorageService(Path baseDirectory) {
        this.baseDirectory = baseDirectory.toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.baseDirectory);
        } catch (IOException ex) {
            throw new StorageException("Failed to initialize local document storage directory.", ex);
        }
    }

    @Override
    public void store(String storageKey, InputStream content, long contentLength, String contentType) {
        Path target = resolveSafePath(storageKey);
        Path parent = target.getParent();
        try {
            if (parent != null) {
                Files.createDirectories(parent);
            }
            Path tempFile = Files.createTempFile(parent != null ? parent : baseDirectory, "upload-", ".tmp");
            try {
                Files.copy(content, tempFile, StandardCopyOption.REPLACE_EXISTING);
                Files.move(tempFile, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException moveEx) {
                // Fallback if filesystem does not support atomic move across files/dirs
                try {
                    Files.move(tempFile, target, StandardCopyOption.REPLACE_EXISTING);
                } finally {
                    Files.deleteIfExists(tempFile);
                }
            }
        } catch (IOException ex) {
            throw new StorageException("Failed to write document to local storage.", ex);
        }
    }

    @Override
    public InputStream load(String storageKey) {
        Path target = resolveSafePath(storageKey);
        if (!Files.exists(target) || !Files.isRegularFile(target)) {
            throw new StorageException("Stored document binary not found.");
        }
        try {
            return Files.newInputStream(target);
        } catch (IOException ex) {
            throw new StorageException("Failed to read document from local storage.", ex);
        }
    }

    @Override
    public void delete(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return;
        }
        Path target = resolveSafePath(storageKey);
        try {
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            throw new StorageException("Failed to delete document from local storage.", ex);
        }
    }

    @Override
    public boolean exists(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return false;
        }
        Path target = resolveSafePath(storageKey);
        return Files.exists(target) && Files.isRegularFile(target);
    }

    Path resolveSafePath(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            throw new StorageException("Storage key must not be empty.");
        }
        if (storageKey.indexOf('\0') >= 0 || storageKey.startsWith("/") || storageKey.startsWith("\\")) {
            throw new StorageException("Invalid storage key.");
        }
        String normalizedKey = storageKey.replace('\\', '/');
        for (String segment : normalizedKey.split("/")) {
            if ("..".equals(segment) || ".".equals(segment) || segment.isEmpty()) {
                throw new StorageException("Invalid storage key path segment.");
            }
        }

        Path resolved = baseDirectory.resolve(normalizedKey).normalize();
        if (!resolved.startsWith(baseDirectory) || resolved.equals(baseDirectory)) {
            throw new StorageException("Storage path escapes base directory.");
        }
        return resolved;
    }

    public Path getBaseDirectory() {
        return baseDirectory;
    }
}
