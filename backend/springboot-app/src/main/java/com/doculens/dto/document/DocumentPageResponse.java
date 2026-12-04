package com.doculens.dto.document;

import java.util.List;

public record DocumentPageResponse(
    List<DocumentResponse> items,
    int page,
    int size,
    long totalElements,
    int totalPages,
    boolean hasNext,
    boolean hasPrevious
) {}
