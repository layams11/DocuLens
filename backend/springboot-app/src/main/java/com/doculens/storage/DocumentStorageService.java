package com.doculens.storage;

import java.io.InputStream;

/**
 * Storage abstraction isolating document binary persistence from controllers and domain services.
 * Supports local filesystem storage for development and S3-compatible object storage in production.
 */
public interface DocumentStorageService {

    /**
     * Persist document bytes under the server-generated storage key.
     */
    void store(String storageKey, InputStream content, long contentLength, String contentType);

    /**
     * Open a stream to the stored document bytes for download or downstream processing.
     */
    InputStream load(String storageKey);

    /**
     * Delete the object identified by storageKey if it exists.
     */
    void delete(String storageKey);

    /**
     * Check whether an object exists for storageKey.
     */
    boolean exists(String storageKey);
}
