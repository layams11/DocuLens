package com.doculens.dto.document;

import java.time.Instant;
import java.util.UUID;

public record DocumentVersionResponse(
    UUID versionId,
    UUID documentId,
    int versionNumber,
    String originalFilename,
    String mimeType,
    long fileSize,
    String checksum,
    Instant createdAt
) {}
