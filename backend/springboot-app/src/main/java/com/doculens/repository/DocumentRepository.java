package com.doculens.repository;

import com.doculens.entity.DocumentEntity;
import com.doculens.entity.DocumentStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface DocumentRepository
    extends JpaRepository<DocumentEntity, UUID>, JpaSpecificationExecutor<DocumentEntity> {

    List<DocumentEntity> findAllByUserUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<DocumentEntity> findByDocumentIdAndUserUserId(UUID documentId, UUID userId);

    boolean existsByUserUserIdAndChecksum(UUID userId, String checksum);

    boolean existsByUserUserIdAndChecksumAndDocumentIdNot(
        UUID userId,
        String checksum,
        UUID documentId
    );

    long countByUserUserIdAndStatus(UUID userId, DocumentStatus status);
}
