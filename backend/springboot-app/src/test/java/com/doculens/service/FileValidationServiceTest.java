package com.doculens.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.doculens.config.DocuLensProperties;
import com.doculens.entity.DocumentType;
import com.doculens.exception.FileTooLargeException;
import com.doculens.exception.InvalidFileException;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

class FileValidationServiceTest {

    private DocuLensProperties properties;
    private FileValidationService validationService;

    @BeforeEach
    void setUp() {
        properties = new DocuLensProperties();
        properties.getStorage().setMaxFileSizeMb(25);
        validationService = new FileValidationService(properties);
    }

    @Test
    void validatesAuthenticPdfDocxAndTxtFiles() throws IOException {
        MockMultipartFile pdf = new MockMultipartFile(
            "file",
            "Research_Paper.pdf",
            "application/pdf",
            "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF".getBytes(StandardCharsets.US_ASCII)
        );
        FileValidationService.ValidatedUpload pdfResult = validationService.validate(pdf);
        assertEquals(DocumentType.PDF, pdfResult.fileType());
        assertEquals(FileValidationService.MIME_PDF, pdfResult.mimeType());
        assertEquals(64, pdfResult.checksum().length());

        MockMultipartFile docx = new MockMultipartFile(
            "file",
            "Policy.docx",
            FileValidationService.MIME_DOCX,
            createMinimalDocxBytes("Clause 1")
        );
        FileValidationService.ValidatedUpload docxResult = validationService.validate(docx);
        assertEquals(DocumentType.DOCX, docxResult.fileType());
        assertEquals(FileValidationService.MIME_DOCX, docxResult.mimeType());

        MockMultipartFile txt = new MockMultipartFile(
            "file",
            "Notes.txt",
            "text/plain",
            "DocuLens source traceability verification notes.".getBytes(StandardCharsets.UTF_8)
        );
        FileValidationService.ValidatedUpload txtResult = validationService.validate(txt);
        assertEquals(DocumentType.TXT, txtResult.fileType());
        assertEquals(FileValidationService.MIME_TXT, txtResult.mimeType());
    }

    @Test
    void rejectsEmptyUnsupportedAndOversizedFiles() {
        MockMultipartFile emptyFile = new MockMultipartFile(
            "file",
            "empty.txt",
            "text/plain",
            new byte[0]
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(emptyFile));

        MockMultipartFile unsupported = new MockMultipartFile(
            "file",
            "payload.exe",
            "application/octet-stream",
            "MZ executable".getBytes(StandardCharsets.US_ASCII)
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(unsupported));

        MultipartFile oversized = mock(MultipartFile.class);
        when(oversized.isEmpty()).thenReturn(false);
        when(oversized.getSize()).thenReturn(26L * 1024L * 1024L);
        assertThrows(FileTooLargeException.class, () -> validationService.validate(oversized));
    }

    @Test
    void rejectsSpoofedOrCorruptedContent() throws IOException {
        MockMultipartFile fakePdf = new MockMultipartFile(
            "file",
            "fake.pdf",
            "application/pdf",
            "Actually just plain text pretending to be PDF".getBytes(StandardCharsets.UTF_8)
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(fakePdf));

        MockMultipartFile mismatchedMime = new MockMultipartFile(
            "file",
            "doc.pdf",
            "image/png",
            "%PDF-1.4\nbody".getBytes(StandardCharsets.US_ASCII)
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(mismatchedMime));

        MockMultipartFile zipWithoutWordParts = new MockMultipartFile(
            "file",
            "fake.docx",
            FileValidationService.MIME_DOCX,
            createZipWithSingleEntry("random.txt", "not a docx")
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(zipWithoutWordParts));

        MockMultipartFile binaryAsTxt = new MockMultipartFile(
            "file",
            "binary.txt",
            "text/plain",
            new byte[] {0x41, 0x00, 0x42, 0x43}
        );
        assertThrows(InvalidFileException.class, () -> validationService.validate(binaryAsTxt));
    }

    @Test
    void generatesOpaqueServerStorageKeyWithoutOriginalFilename() {
        UUID userId = UUID.randomUUID();
        UUID docId = UUID.randomUUID();
        String key = validationService.generateStorageKey(userId, docId, 2, DocumentType.PDF);

        assertTrue(key.startsWith("users/" + userId + "/documents/" + docId + "/v2/"));
        assertTrue(key.endsWith(".pdf"));
        assertFalse(key.contains("Sensitive_Client_Name"));
    }

    private byte[] createMinimalDocxBytes(String text) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry("[Content_Types].xml"));
            zos.write("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"/>".getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();

            zos.putNextEntry(new ZipEntry("word/document.xml"));
            zos.write(("<w:document><w:body><w:p><w:r><w:t>" + text + "</w:t></w:r></w:p></w:body></w:document>")
                .getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        return baos.toByteArray();
    }

    private byte[] createZipWithSingleEntry(String entryName, String body) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            zos.putNextEntry(new ZipEntry(entryName));
            zos.write(body.getBytes(StandardCharsets.UTF_8));
            zos.closeEntry();
        }
        return baos.toByteArray();
    }
}
