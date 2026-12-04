package com.doculens.service;

import com.doculens.config.DocuLensProperties;
import com.doculens.entity.DocumentType;
import com.doculens.exception.FileTooLargeException;
import com.doculens.exception.InvalidFileException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/**
 * Validates uploaded documents using extension checks, declared MIME checks,
 * magic-byte / structural inspection, size limits, filename sanitization, and SHA-256 hashing.
 */
@Service
public class FileValidationService {

    public static final String MIME_PDF = "application/pdf";
    public static final String MIME_DOCX =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    public static final String MIME_TXT = "text/plain";

    private static final Set<String> ALLOWED_PDF_DECLARED_MIMES = Set.of(
        MIME_PDF,
        "application/x-pdf",
        "application/octet-stream"
    );

    private static final Set<String> ALLOWED_DOCX_DECLARED_MIMES = Set.of(
        MIME_DOCX,
        "application/zip",
        "application/x-zip-compressed",
        "application/octet-stream"
    );

    private static final Set<String> ALLOWED_TXT_DECLARED_MIMES = Set.of(
        MIME_TXT,
        "application/octet-stream"
    );

    private final DocuLensProperties properties;

    public FileValidationService(DocuLensProperties properties) {
        this.properties = properties;
    }

    public ValidatedUpload validate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new InvalidFileException("Uploaded file is empty or missing.");
        }

        long maxBytes = properties.getStorage().getMaxFileSizeBytes();
        if (file.getSize() > maxBytes) {
            throw new FileTooLargeException(
                "File exceeds the maximum allowed size of "
                    + properties.getStorage().getMaxFileSizeMb()
                    + " MB."
            );
        }

        String sanitizedFilename = sanitizeFilename(file.getOriginalFilename());
        DocumentType fileType = resolveTypeFromExtension(sanitizedFilename);

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException ex) {
            throw new InvalidFileException("Unable to read uploaded file content.");
        }

        if (content.length == 0) {
            throw new InvalidFileException("Uploaded file is empty (0 bytes).");
        }
        if (content.length > maxBytes) {
            throw new FileTooLargeException(
                "File exceeds the maximum allowed size of "
                    + properties.getStorage().getMaxFileSizeMb()
                    + " MB."
            );
        }

        String declaredMime = normalizeMime(file.getContentType());
        String canonicalMime = validateDeclaredAndActualContent(fileType, declaredMime, content);
        String checksum = sha256Hex(content);

        return new ValidatedUpload(
            sanitizedFilename,
            fileType,
            canonicalMime,
            content.length,
            checksum,
            content
        );
    }

    public String sanitizeFilename(String rawFilename) {
        if (rawFilename == null || rawFilename.isBlank()) {
            throw new InvalidFileException("Filename must not be empty.");
        }
        if (rawFilename.indexOf('\0') >= 0) {
            throw new InvalidFileException("Filename contains invalid null characters.");
        }

        String normalized = rawFilename.replace('\\', '/');
        int lastSlash = normalized.lastIndexOf('/');
        String baseName = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        baseName = baseName.replaceAll("[\\p{Cntrl}]", "").trim();

        if (baseName.isEmpty() || ".".equals(baseName) || "..".equals(baseName) || baseName.contains("..")) {
            throw new InvalidFileException("Filename is invalid.");
        }
        if (baseName.length() > 255) {
            throw new InvalidFileException("Filename must not exceed 255 characters.");
        }
        return baseName;
    }

    public String generateStorageKey(UUID userId, UUID documentId, int versionNumber, DocumentType fileType) {
        String ext = fileType.name().toLowerCase(Locale.ROOT);
        return "users/" + userId + "/documents/" + documentId + "/v" + versionNumber + "/"
            + UUID.randomUUID() + "." + ext;
    }

    private DocumentType resolveTypeFromExtension(String filename) {
        int dotIdx = filename.lastIndexOf('.');
        if (dotIdx <= 0 || dotIdx == filename.length() - 1) {
            throw new InvalidFileException(
                "Unsupported file extension. Only PDF, DOCX, and TXT files are allowed."
            );
        }
        String ext = filename.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
        return switch (ext) {
            case "pdf" -> DocumentType.PDF;
            case "docx" -> DocumentType.DOCX;
            case "txt" -> DocumentType.TXT;
            default -> throw new InvalidFileException(
                "Unsupported file extension '." + ext + "'. Only PDF, DOCX, and TXT files are allowed."
            );
        };
    }

    private String normalizeMime(String rawMime) {
        if (rawMime == null || rawMime.isBlank()) {
            return "";
        }
        int semicolon = rawMime.indexOf(';');
        String base = semicolon >= 0 ? rawMime.substring(0, semicolon) : rawMime;
        return base.trim().toLowerCase(Locale.ROOT);
    }

    private String validateDeclaredAndActualContent(
        DocumentType fileType,
        String declaredMime,
        byte[] content
    ) {
        return switch (fileType) {
            case PDF -> {
                if (!declaredMime.isEmpty() && !ALLOWED_PDF_DECLARED_MIMES.contains(declaredMime)) {
                    throw new InvalidFileException(
                        "File content type '" + declaredMime + "' does not match PDF document format."
                    );
                }
                validatePdfMagicBytes(content);
                yield MIME_PDF;
            }
            case DOCX -> {
                if (!declaredMime.isEmpty() && !ALLOWED_DOCX_DECLARED_MIMES.contains(declaredMime)) {
                    throw new InvalidFileException(
                        "File content type '" + declaredMime + "' does not match DOCX document format."
                    );
                }
                validateDocxStructure(content);
                yield MIME_DOCX;
            }
            case TXT -> {
                if (!declaredMime.isEmpty() && !ALLOWED_TXT_DECLARED_MIMES.contains(declaredMime)) {
                    throw new InvalidFileException(
                        "File content type '" + declaredMime + "' does not match plain text format."
                    );
                }
                validateUtf8PlainText(content);
                yield MIME_TXT;
            }
        };
    }

    private void validatePdfMagicBytes(byte[] content) {
        if (content.length < 8
            || content[0] != '%'
            || content[1] != 'P'
            || content[2] != 'D'
            || content[3] != 'F'
            || content[4] != '-') {
            throw new InvalidFileException("File is not a valid PDF document (invalid PDF signature).");
        }
    }

    private void validateDocxStructure(byte[] content) {
        if (content.length < 4
            || content[0] != 0x50
            || content[1] != 0x4B
            || content[2] != 0x03
            || content[3] != 0x04) {
            throw new InvalidFileException("File is not a valid DOCX archive.");
        }

        boolean hasContentTypes = false;
        boolean hasWordDocument = false;
        int entryCount = 0;

        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(content))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entryCount++;
                if (entryCount > 2000) {
                    throw new InvalidFileException("DOCX archive contains too many entries.");
                }
                String name = entry.getName();
                if ("[Content_Types].xml".equals(name)) {
                    hasContentTypes = true;
                } else if ("word/document.xml".equals(name)) {
                    hasWordDocument = true;
                }
                if (hasContentTypes && hasWordDocument) {
                    break;
                }
            }
        } catch (IOException ex) {
            throw new InvalidFileException("Uploaded DOCX file is corrupted or unreadable.");
        }

        if (!hasContentTypes || !hasWordDocument) {
            throw new InvalidFileException(
                "Uploaded file is not a valid DOCX document (missing required Word XML parts)."
            );
        }
    }

    private void validateUtf8PlainText(byte[] content) {
        for (byte b : content) {
            if (b == 0) {
                throw new InvalidFileException("TXT file contains binary null bytes and is not valid plain text.");
            }
        }

        CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
            .onMalformedInput(CodingErrorAction.REPORT)
            .onUnmappableCharacter(CodingErrorAction.REPORT);

        try {
            CharBuffer decoded = decoder.decode(ByteBuffer.wrap(content));
            if (decoded.toString().isBlank()) {
                throw new InvalidFileException("TXT file contains only whitespace.");
            }
        } catch (CharacterCodingException ex) {
            throw new InvalidFileException("TXT file is not valid UTF-8 plain text.");
        }
    }

    private String sha256Hex(byte[] content) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(content));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 MessageDigest unavailable.", ex);
        }
    }

    public record ValidatedUpload(
        String filename,
        DocumentType fileType,
        String mimeType,
        long fileSize,
        String checksum,
        byte[] content
    ) {}
}
