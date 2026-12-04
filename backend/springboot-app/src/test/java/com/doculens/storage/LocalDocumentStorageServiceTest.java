package com.doculens.storage;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.doculens.exception.StorageException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalDocumentStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void storeLoadExistsAndDeleteLifecycleWorksSafely() throws IOException {
        LocalDocumentStorageService storage = new LocalDocumentStorageService(tempDir);
        byte[] payload = "%PDF-1.4\nSample content".getBytes(StandardCharsets.US_ASCII);
        String key = "users/u1/documents/d1/v1/file.pdf";

        storage.store(key, new ByteArrayInputStream(payload), payload.length, "application/pdf");
        assertTrue(storage.exists(key));

        try (InputStream in = storage.load(key)) {
            assertArrayEquals(payload, in.readAllBytes());
        }

        storage.delete(key);
        assertFalse(storage.exists(key));
    }

    @Test
    void blocksPathTraversalAndInvalidKeys() {
        LocalDocumentStorageService storage = new LocalDocumentStorageService(tempDir);
        byte[] payload = "test".getBytes(StandardCharsets.UTF_8);

        assertThrows(
            StorageException.class,
            () -> storage.store("../escape.txt", new ByteArrayInputStream(payload), payload.length, "text/plain")
        );
        assertThrows(
            StorageException.class,
            () -> storage.store("users/../other/escape.txt", new ByteArrayInputStream(payload), payload.length, "text/plain")
        );
        assertThrows(
            StorageException.class,
            () -> storage.load("/etc/passwd")
        );
        assertThrows(
            StorageException.class,
            () -> storage.delete("")
        );
    }
}
