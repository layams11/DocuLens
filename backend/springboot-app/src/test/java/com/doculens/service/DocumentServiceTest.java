package com.doculens.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.doculens.config.DocuLensProperties;
import com.doculens.entity.DocumentEntity;
import com.doculens.entity.UserEntity;
import com.doculens.exception.StorageException;
import com.doculens.exception.UnauthorizedAccessException;
import com.doculens.repository.DocumentRepository;
import com.doculens.repository.DocumentVersionRepository;
import com.doculens.repository.UserRepository;
import com.doculens.storage.DocumentStorageService;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class DocumentServiceTest {

    private DocumentRepository documentRepository;
    private DocumentVersionRepository documentVersionRepository;
    private UserRepository userRepository;
    private DocumentStorageService storageService;
    private DocumentService documentService;

    @BeforeEach
    void setUp() {
        documentRepository = mock(DocumentRepository.class);
        documentVersionRepository = mock(DocumentVersionRepository.class);
        userRepository = mock(UserRepository.class);
        storageService = mock(DocumentStorageService.class);

        DocuLensProperties props = new DocuLensProperties();
        FileValidationService validationService = new FileValidationService(props);

        documentService = new DocumentService(
            documentRepository,
            documentVersionRepository,
            userRepository,
            validationService,
            storageService
        );
    }

    @Test
    void storageFailurePreventsDatabasePersistence() {
        UUID userId = UUID.randomUUID();
        UserEntity user = new UserEntity();
        user.setUserId(userId);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(documentRepository.existsByUserUserIdAndChecksum(any(), anyString())).thenReturn(false);

        doThrow(new StorageException("Disk full"))
            .when(storageService)
            .store(anyString(), any(), anyLong(), anyString());

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "notes.txt",
            "text/plain",
            "Valid content".getBytes(StandardCharsets.UTF_8)
        );

        assertThrows(StorageException.class, () -> documentService.uploadDocument(userId, file, null));
        verify(documentRepository, never()).saveAndFlush(any());
    }

    @Test
    void databaseFailureCleansUpStoredBinary() {
        UUID userId = UUID.randomUUID();
        UserEntity user = new UserEntity();
        user.setUserId(userId);
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(documentRepository.existsByUserUserIdAndChecksum(any(), anyString())).thenReturn(false);
        when(documentRepository.saveAndFlush(any())).thenThrow(new RuntimeException("DB write error"));

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "notes.txt",
            "text/plain",
            "Valid content".getBytes(StandardCharsets.UTF_8)
        );

        assertThrows(RuntimeException.class, () -> documentService.uploadDocument(userId, file, null));
        verify(storageService).delete(anyString());
    }

    @Test
    void rejectsCrossUserDocumentAccess() {
        UUID ownerId = UUID.randomUUID();
        UUID otherUserId = UUID.randomUUID();
        UUID docId = UUID.randomUUID();

        UserEntity owner = new UserEntity();
        owner.setUserId(ownerId);
        DocumentEntity doc = new DocumentEntity();
        doc.setDocumentId(docId);
        doc.setUser(owner);

        when(documentRepository.findById(docId)).thenReturn(Optional.of(doc));

        assertThrows(
            UnauthorizedAccessException.class,
            () -> documentService.getDocument(otherUserId, docId)
        );
    }
}
