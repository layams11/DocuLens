package com.doculens.repository;

import com.doculens.entity.CitationEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CitationRepository extends JpaRepository<CitationEntity, UUID> {
    List<CitationEntity> findAllByMessageMessageIdOrderByCitationNumberAsc(UUID messageId);
}
