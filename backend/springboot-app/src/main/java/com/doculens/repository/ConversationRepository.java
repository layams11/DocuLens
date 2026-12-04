package com.doculens.repository;

import com.doculens.entity.ConversationEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConversationRepository extends JpaRepository<ConversationEntity, UUID> {
    List<ConversationEntity> findAllByUserUserIdOrderByUpdatedAtDesc(UUID userId);
    Optional<ConversationEntity> findByConversationIdAndUserUserId(UUID conversationId, UUID userId);
}
