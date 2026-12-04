package com.doculens.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "citations")
public class CitationEntity {

    @Id
    @Column(name = "citation_id", nullable = false, updatable = false)
    private UUID citationId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id", nullable = false)
    private MessageEntity message;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chunk_id", nullable = false)
    private DocumentChunkEntity chunk;

    @Column(name = "citation_number", nullable = false)
    private Integer citationNumber;

    @Column(name = "quoted_text", nullable = false, columnDefinition = "TEXT")
    private String quotedText;

    @Column(name = "page_number", nullable = false)
    private Integer pageNumber;

    @Column(name = "relevance_score", nullable = false)
    private Double relevanceScore;

    @PrePersist
    void onCreate() {
        if (citationId == null) {
            citationId = UUID.randomUUID();
        }
    }

    public UUID getCitationId() {
        return citationId;
    }

    public void setCitationId(UUID citationId) {
        this.citationId = citationId;
    }

    public MessageEntity getMessage() {
        return message;
    }

    public void setMessage(MessageEntity message) {
        this.message = message;
    }

    public DocumentChunkEntity getChunk() {
        return chunk;
    }

    public void setChunk(DocumentChunkEntity chunk) {
        this.chunk = chunk;
    }

    public Integer getCitationNumber() {
        return citationNumber;
    }

    public void setCitationNumber(Integer citationNumber) {
        this.citationNumber = citationNumber;
    }

    public String getQuotedText() {
        return quotedText;
    }

    public void setQuotedText(String quotedText) {
        this.quotedText = quotedText;
    }

    public Integer getPageNumber() {
        return pageNumber;
    }

    public void setPageNumber(Integer pageNumber) {
        this.pageNumber = pageNumber;
    }

    public Double getRelevanceScore() {
        return relevanceScore;
    }

    public void setRelevanceScore(Double relevanceScore) {
        this.relevanceScore = relevanceScore;
    }
}
