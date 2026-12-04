package com.doculens.dto.document;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateDocumentRequest(
    @NotBlank(message = "Filename is required.")
    @Size(min = 1, max = 255, message = "Filename must be between 1 and 255 characters.")
    String filename
) {}
