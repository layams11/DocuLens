package com.doculens.repository;

import com.doculens.entity.MessageEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageRepository extends JpaRepository<MessageEntity, UUID> {
    List<MessageEntity> findAllByConversationConversationIdOrderByCreatedAtAsc(UUID conversationId);
}
