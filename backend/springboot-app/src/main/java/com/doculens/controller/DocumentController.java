package com.doculens.controller;

import com.doculens.dto.document.DocumentPageResponse;
import com.doculens.dto.document.DocumentResponse;
import com.doculens.dto.document.DocumentVersionResponse;
import com.doculens.dto.document.UpdateDocumentRequest;
import com.doculens.entity.DocumentStatus;
import com.doculens.entity.DocumentType;
import com.doculens.security.UserPrincipal;
import com.doculens.service.DocumentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/documents")
@Tag(name = "Documents", description = "Document upload, listing, metadata updates, versioning, and download APIs")
public class DocumentController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
        "createdAt",
        "updatedAt",
        "filename",
        "fileSize",
        "status"
    );

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a document (PDF, DOCX, TXT) or a new version when documentId is provided")
    public ResponseEntity<DocumentResponse> uploadDocument(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam("file") MultipartFile file,
        @RequestParam(value = "documentId", required = false) UUID documentId
    ) {
        DocumentResponse created = documentService.uploadDocument(principal.getUserId(), file, documentId);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping(value = "/{id}/versions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a new version for an existing document")
    public ResponseEntity<DocumentResponse> uploadDocumentVersion(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @RequestParam("file") MultipartFile file
    ) {
        DocumentResponse updated = documentService.uploadNewVersion(principal.getUserId(), id, file);
        return ResponseEntity.status(HttpStatus.CREATED).body(updated);
    }

    @GetMapping
    @Operation(summary = "List authenticated user's documents with pagination and filters")
    public ResponseEntity<DocumentPageResponse> listDocuments(
        @AuthenticationPrincipal UserPrincipal principal,
        @RequestParam(required = false) String search,
        @RequestParam(required = false) DocumentStatus status,
        @RequestParam(required = false) DocumentType fileType,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @RequestParam(defaultValue = "createdAt") String sortBy,
        @RequestParam(defaultValue = "desc") String sortDir
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        String safeSortField = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "createdAt";
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir)
            ? Sort.Direction.ASC
            : Sort.Direction.DESC;
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(direction, safeSortField));

        return ResponseEntity.ok(
            documentService.listDocuments(principal.getUserId(), search, status, fileType, pageable)
        );
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve metadata for a document owned by the authenticated user")
    public ResponseEntity<DocumentResponse> getDocument(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        return ResponseEntity.ok(documentService.getDocument(principal.getUserId(), id));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Rename or update supported metadata for a document")
    public ResponseEntity<DocumentResponse> updateDocument(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @Valid @RequestBody UpdateDocumentRequest request
    ) {
        return ResponseEntity.ok(documentService.updateDocument(principal.getUserId(), id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a document, its version history, and stored binaries")
    public ResponseEntity<Void> deleteDocument(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        documentService.deleteDocument(principal.getUserId(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{id}/download")
    @Operation(summary = "Download the original document binary (or a specific version)")
    public ResponseEntity<InputStreamResource> downloadDocument(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id,
        @RequestParam(required = false) Integer versionNumber
    ) {
        DocumentService.DocumentDownload download = documentService.downloadDocument(
            principal.getUserId(),
            id,
            versionNumber
        );

        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(download.mimeType());
        } catch (Exception ex) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }

        ContentDisposition contentDisposition = ContentDisposition.attachment()
            .filename(download.filename(), StandardCharsets.UTF_8)
            .build();

        ResponseEntity.BodyBuilder builder = ResponseEntity.ok()
            .contentType(mediaType)
            .header(HttpHeaders.CONTENT_DISPOSITION, contentDisposition.toString())
            .header("X-Content-Type-Options", "nosniff");

        if (download.fileSize() > 0) {
            builder.contentLength(download.fileSize());
        }

        return builder.body(new InputStreamResource(download.stream()));
    }

    @GetMapping("/{id}/versions")
    @Operation(summary = "Retrieve version history for a document")
    public ResponseEntity<List<DocumentVersionResponse>> getDocumentVersions(
        @AuthenticationPrincipal UserPrincipal principal,
        @PathVariable UUID id
    ) {
        return ResponseEntity.ok(documentService.getDocumentVersions(principal.getUserId(), id));
    }
}
