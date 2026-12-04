package com.doculens.repository;

import com.doculens.entity.DocumentVersionEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentVersionRepository extends JpaRepository<DocumentVersionEntity, UUID> {

    List<DocumentVersionEntity> findAllByDocumentDocumentIdOrderByVersionNumberDesc(UUID documentId);

    List<DocumentVersionEntity> findAllByDocumentDocumentIdAndDocumentUserUserIdOrderByVersionNumberDesc(
        UUID documentId,
        UUID userId
    );

    Optional<DocumentVersionEntity> findByDocumentDocumentIdAndDocumentUserUserIdAndVersionNumber(
        UUID documentId,
        UUID userId,
        Integer versionNumber
    );

    boolean existsByDocumentDocumentIdAndChecksum(UUID documentId, String checksum);

    int countByDocumentDocumentId(UUID documentId);
}
