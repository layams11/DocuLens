package com.doculens.dto.document;

import com.doculens.entity.DocumentStatus;
import com.doculens.entity.DocumentType;
import java.time.Instant;
import java.util.UUID;

public record DocumentResponse(
    UUID id,
    String filename,
    DocumentType fileType,
    String mimeType,
    long fileSize,
    String checksum,
    DocumentStatus status,
    int currentVersion,
    long versionCount,
    Instant createdAt,
    Instant updatedAt
) {}
