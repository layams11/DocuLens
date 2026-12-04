package com.doculens.repository;

import com.doculens.entity.DocumentChunkEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentChunkRepository extends JpaRepository<DocumentChunkEntity, UUID> {
    List<DocumentChunkEntity> findAllByDocumentDocumentIdOrderByChunkIndexAsc(UUID documentId);
    long countByDocumentDocumentId(UUID documentId);
    void deleteAllByDocumentDocumentId(UUID documentId);
}
