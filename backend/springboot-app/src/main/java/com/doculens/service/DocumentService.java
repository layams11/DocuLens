package com.doculens.service;

import com.doculens.dto.document.DocumentPageResponse;
import com.doculens.dto.document.DocumentResponse;
import com.doculens.dto.document.DocumentVersionResponse;
import com.doculens.dto.document.UpdateDocumentRequest;
import com.doculens.entity.DocumentEntity;
import com.doculens.entity.DocumentStatus;
import com.doculens.entity.DocumentType;
import com.doculens.entity.DocumentVersionEntity;
import com.doculens.entity.UserEntity;
import com.doculens.exception.DuplicateDocumentException;
import com.doculens.exception.InvalidFileException;
import com.doculens.exception.ResourceNotFoundException;
import com.doculens.exception.UnauthorizedAccessException;
import com.doculens.repository.DocumentRepository;
import com.doculens.repository.DocumentVersionRepository;
import com.doculens.repository.UserRepository;
import com.doculens.storage.DocumentStorageService;
import jakarta.persistence.criteria.Predicate;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;
    private final DocumentVersionRepository documentVersionRepository;
    private final UserRepository userRepository;
    private final FileValidationService fileValidationService;
    private final DocumentStorageService documentStorageService;

    public DocumentService(
        DocumentRepository documentRepository,
        DocumentVersionRepository documentVersionRepository,
        UserRepository userRepository,
        FileValidationService fileValidationService,
        DocumentStorageService documentStorageService
    ) {
        this.documentRepository = documentRepository;
        this.documentVersionRepository = documentVersionRepository;
        this.userRepository = userRepository;
        this.fileValidationService = fileValidationService;
        this.documentStorageService = documentStorageService;
    }

    @Transactional
    public DocumentResponse uploadDocument(UUID userId, MultipartFile file, UUID targetDocumentId) {
        FileValidationService.ValidatedUpload validated = fileValidationService.validate(file);

        if (targetDocumentId != null) {
            return uploadNewVersionInternal(userId, targetDocumentId, validated);
        }

        UserEntity user = userRepository
            .findById(userId)
            .orElseThrow(() -> new ResourceNotFoundException("Authenticated user account not found."));

        if (documentRepository.existsByUserUserIdAndChecksum(userId, validated.checksum())) {
            throw new DuplicateDocumentException(
                "A document with identical content already exists in your library."
            );
        }

        UUID documentId = UUID.randomUUID();
        int versionNumber = 1;
        String storageKey = fileValidationService.generateStorageKey(
            userId,
            documentId,
            versionNumber,
            validated.fileType()
        );

        documentStorageService.store(
            storageKey,
            new ByteArrayInputStream(validated.content()),
            validated.fileSize(),
            validated.mimeType()
        );

        try {
            DocumentEntity doc = new DocumentEntity();
            doc.setDocumentId(documentId);
            doc.setUser(user);
            doc.setFilename(validated.filename());
            doc.setFileType(validated.fileType());
            doc.setMimeType(validated.mimeType());
            doc.setFileSize(validated.fileSize());
            doc.setStorageKey(storageKey);
            doc.setChecksum(validated.checksum());
            doc.setStatus(DocumentStatus.UPLOADED);
            doc.setCurrentVersion(versionNumber);

            DocumentEntity savedDoc = documentRepository.saveAndFlush(doc);

            DocumentVersionEntity version = new DocumentVersionEntity();
            version.setVersionId(UUID.randomUUID());
            version.setDocument(savedDoc);
            version.setVersionNumber(versionNumber);
            version.setStorageKey(storageKey);
            version.setChecksum(validated.checksum());
            version.setMimeType(validated.mimeType());
            version.setFileSize(validated.fileSize());
            version.setOriginalFilename(validated.filename());
            documentVersionRepository.saveAndFlush(version);

            return toResponse(savedDoc, 1L);
        } catch (RuntimeException ex) {
            cleanupQuietly(storageKey);
            throw ex;
        }
    }

    @Transactional
    public DocumentResponse uploadNewVersion(UUID userId, UUID documentId, MultipartFile file) {
        FileValidationService.ValidatedUpload validated = fileValidationService.validate(file);
        return uploadNewVersionInternal(userId, documentId, validated);
    }

    private DocumentResponse uploadNewVersionInternal(
        UUID userId,
        UUID documentId,
        FileValidationService.ValidatedUpload validated
    ) {
        DocumentEntity doc = requireOwnedDocument(userId, documentId);

        if (documentVersionRepository.existsByDocumentDocumentIdAndChecksum(documentId, validated.checksum())) {
            throw new DuplicateDocumentException(
                "This file is identical to an existing version of this document."
            );
        }
        if (documentRepository.existsByUserUserIdAndChecksumAndDocumentIdNot(
            userId,
            validated.checksum(),
            documentId
        )) {
            throw new DuplicateDocumentException(
                "Another document in your library already has identical content."
            );
        }

        int nextVersion = (doc.getCurrentVersion() == null ? 1 : doc.getCurrentVersion()) + 1;
        String newStorageKey = fileValidationService.generateStorageKey(
            userId,
            documentId,
            nextVersion,
            validated.fileType()
        );

        documentStorageService.store(
            newStorageKey,
            new ByteArrayInputStream(validated.content()),
            validated.fileSize(),
            validated.mimeType()
        );

        try {
            doc.setFileType(validated.fileType());
            doc.setMimeType(validated.mimeType());
            doc.setFileSize(validated.fileSize());
            doc.setStorageKey(newStorageKey);
            doc.setChecksum(validated.checksum());
            doc.setStatus(DocumentStatus.UPLOADED);
            doc.setCurrentVersion(nextVersion);

            DocumentEntity savedDoc = documentRepository.saveAndFlush(doc);

            DocumentVersionEntity version = new DocumentVersionEntity();
            version.setVersionId(UUID.randomUUID());
            version.setDocument(savedDoc);
            version.setVersionNumber(nextVersion);
            version.setStorageKey(newStorageKey);
            version.setChecksum(validated.checksum());
            version.setMimeType(validated.mimeType());
            version.setFileSize(validated.fileSize());
            version.setOriginalFilename(validated.filename());
            documentVersionRepository.saveAndFlush(version);

            long versionCount = documentVersionRepository.countByDocumentDocumentId(documentId);
            return toResponse(savedDoc, versionCount);
        } catch (RuntimeException ex) {
            cleanupQuietly(newStorageKey);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public DocumentPageResponse listDocuments(
        UUID userId,
        String search,
        DocumentStatus status,
        DocumentType fileType,
        Pageable pageable
    ) {
        Specification<DocumentEntity> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("user").get("userId"), userId));

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (fileType != null) {
                predicates.add(cb.equal(root.get("fileType"), fileType));
            }
            if (search != null && !search.isBlank()) {
                String escaped = escapeLike(search.trim().toLowerCase(Locale.ROOT));
                predicates.add(
                    cb.like(cb.lower(root.get("filename")), "%" + escaped + "%", '\\')
                );
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<DocumentEntity> page = documentRepository.findAll(spec, pageable);
        List<DocumentResponse> items = page.getContent().stream()
            .map(doc -> toResponse(doc, Math.max(1L, documentVersionRepository.countByDocumentDocumentId(doc.getDocumentId()))))
            .toList();

        return new DocumentPageResponse(
            items,
            page.getNumber(),
            page.getSize(),
            page.getTotalElements(),
            page.getTotalPages(),
            page.hasNext(),
            page.hasPrevious()
        );
    }

    @Transactional(readOnly = true)
    public DocumentResponse getDocument(UUID userId, UUID documentId) {
        DocumentEntity doc = requireOwnedDocument(userId, documentId);
        long versionCount = Math.max(1L, documentVersionRepository.countByDocumentDocumentId(documentId));
        return toResponse(doc, versionCount);
    }

    @Transactional
    public DocumentResponse updateDocument(
        UUID userId,
        UUID documentId,
        UpdateDocumentRequest request
    ) {
        DocumentEntity doc = requireOwnedDocument(userId, documentId);
        String sanitized = fileValidationService.sanitizeFilename(request.filename());

        String expectedExt = "." + doc.getFileType().name().toLowerCase(Locale.ROOT);
        int dotIdx = sanitized.lastIndexOf('.');
        String updatedFilename;
        if (dotIdx > 0 && dotIdx < sanitized.length() - 1) {
            String providedExt = sanitized.substring(dotIdx).toLowerCase(Locale.ROOT);
            if (!providedExt.equals(expectedExt)) {
                throw new InvalidFileException(
                    "Cannot change document extension from " + expectedExt + " to " + providedExt + "."
                );
            }
            updatedFilename = sanitized;
        } else {
            updatedFilename = sanitized + expectedExt;
        }

        if (updatedFilename.length() > 255) {
            throw new InvalidFileException("Filename must not exceed 255 characters.");
        }

        doc.setFilename(updatedFilename);
        DocumentEntity saved = documentRepository.saveAndFlush(doc);
        long versionCount = Math.max(1L, documentVersionRepository.countByDocumentDocumentId(documentId));
        return toResponse(saved, versionCount);
    }

    @Transactional
    public void deleteDocument(UUID userId, UUID documentId) {
        DocumentEntity doc = requireOwnedDocument(userId, documentId);
        List<DocumentVersionEntity> versions =
            documentVersionRepository.findAllByDocumentDocumentIdOrderByVersionNumberDesc(documentId);

        Set<String> storageKeys = new LinkedHashSet<>();
        for (DocumentVersionEntity version : versions) {
            storageKeys.add(version.getStorageKey());
        }
        storageKeys.add(doc.getStorageKey());

        documentVersionRepository.deleteAll(versions);
        documentVersionRepository.flush();
        documentRepository.delete(doc);
        documentRepository.flush();

        for (String key : storageKeys) {
            documentStorageService.delete(key);
        }
    }

    @Transactional(readOnly = true)
    public DocumentDownload downloadDocument(
        UUID userId,
        UUID documentId,
        Integer versionNumber
    ) {
        DocumentEntity doc = requireOwnedDocument(userId, documentId);

        String storageKey;
        String mimeType;
        long fileSize;
        String downloadFilename;

        if (versionNumber != null) {
            DocumentVersionEntity version = documentVersionRepository
                .findByDocumentDocumentIdAndDocumentUserUserIdAndVersionNumber(
                    documentId,
                    userId,
                    versionNumber
                )
                .orElseThrow(() -> new ResourceNotFoundException(
                    "Requested document version " + versionNumber + " was not found."
                ));
            storageKey = version.getStorageKey();
            mimeType = version.getMimeType();
            fileSize = version.getFileSize();
            downloadFilename = version.getOriginalFilename() != null && !version.getOriginalFilename().isBlank()
                ? version.getOriginalFilename()
                : doc.getFilename();
        } else {
            storageKey = doc.getStorageKey();
            mimeType = doc.getMimeType();
            fileSize = doc.getFileSize();
            downloadFilename = doc.getFilename();
        }

        InputStream stream = documentStorageService.load(storageKey);
        return new DocumentDownload(stream, downloadFilename, mimeType, fileSize);
    }

    @Transactional(readOnly = true)
    public List<DocumentVersionResponse> getDocumentVersions(UUID userId, UUID documentId) {
        requireOwnedDocument(userId, documentId);
        return documentVersionRepository
            .findAllByDocumentDocumentIdAndDocumentUserUserIdOrderByVersionNumberDesc(documentId, userId)
            .stream()
            .map(v -> new DocumentVersionResponse(
                v.getVersionId(),
                documentId,
                v.getVersionNumber(),
                v.getOriginalFilename(),
                v.getMimeType(),
                v.getFileSize(),
                v.getChecksum(),
                v.getCreatedAt()
            ))
            .toList();
    }

    private DocumentEntity requireOwnedDocument(UUID userId, UUID documentId) {
        DocumentEntity doc = documentRepository
            .findById(documentId)
            .orElseThrow(() -> new ResourceNotFoundException("Document not found."));
        if (!doc.getUser().getUserId().equals(userId)) {
            throw new UnauthorizedAccessException("You do not have permission to access this document.");
        }
        return doc;
    }

    private DocumentResponse toResponse(DocumentEntity doc, long versionCount) {
        return new DocumentResponse(
            doc.getDocumentId(),
            doc.getFilename(),
            doc.getFileType(),
            doc.getMimeType(),
            doc.getFileSize(),
            doc.getChecksum(),
            doc.getStatus(),
            doc.getCurrentVersion() == null ? 1 : doc.getCurrentVersion(),
            versionCount,
            doc.getCreatedAt(),
            doc.getUpdatedAt()
        );
    }

    private String escapeLike(String value) {
        return value
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_");
    }

    private void cleanupQuietly(String storageKey) {
        try {
            documentStorageService.delete(storageKey);
        } catch (RuntimeException ignored) {
            // Best-effort cleanup after failed database persistence
        }
    }

    public record DocumentDownload(
        InputStream stream,
        String filename,
        String mimeType,
        long fileSize
    ) {}
}
