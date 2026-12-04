package com.doculens.controller;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.doculens.entity.DocumentEntity;
import com.doculens.repository.DocumentRepository;
import com.doculens.security.CookieService;
import com.doculens.storage.DocumentStorageService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DocumentControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private DocumentStorageService storageService;

    @Test
    void unauthenticatedRequestsAreRejectedWith401() throws Exception {
        mockMvc.perform(get("/api/documents"))
            .andExpect(status().isUnauthorized());

        MockMultipartFile file = new MockMultipartFile(
            "file",
            "test.txt",
            "text/plain",
            "Hello world".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/documents").file(file))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void fullDocumentLifecycleVersioningPaginationAndOwnershipIsolation() throws Exception {
        Cookie ownerCookie = registerAndGetCookie("Owner One", "owner-" + UUID.randomUUID() + "@doculens.ai");
        Cookie otherCookie = registerAndGetCookie("Other User", "other-" + UUID.randomUUID() + "@doculens.ai");

        // 1. Upload valid PDF, DOCX, and TXT
        byte[] pdfV1Bytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile pdfFile = new MockMultipartFile(
            "file",
            "Q4_Architecture.pdf",
            "application/pdf",
            pdfV1Bytes
        );

        MvcResult pdfUpload = mockMvc.perform(
                multipart("/api/documents").file(pdfFile).cookie(ownerCookie)
            )
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.filename").value("Q4_Architecture.pdf"))
            .andExpect(jsonPath("$.fileType").value("PDF"))
            .andExpect(jsonPath("$.status").value("UPLOADED"))
            .andExpect(jsonPath("$.currentVersion").value(1))
            .andExpect(jsonPath("$.storageKey").doesNotExist())
            .andReturn();

        UUID pdfId = UUID.fromString(
            objectMapper.readTree(pdfUpload.getResponse().getContentAsString()).get("id").asText()
        );

        // Duplicate content upload is blocked with 409 Conflict
        mockMvc.perform(multipart("/api/documents").file(pdfFile).cookie(ownerCookie))
            .andExpect(status().isConflict());

        // Unsupported / spoofed upload is rejected with 400 Bad Request
        MockMultipartFile spoofedPdf = new MockMultipartFile(
            "file",
            "spoofed.pdf",
            "application/pdf",
            "Plain text masquerading as PDF".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/documents").file(spoofedPdf).cookie(ownerCookie))
            .andExpect(status().isBadRequest());

        MockMultipartFile docxFile = new MockMultipartFile(
            "file",
            "Compliance_Review.docx",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            createMinimalDocxBytes("Compliance clause")
        );
        mockMvc.perform(multipart("/api/documents").file(docxFile).cookie(ownerCookie))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("UPLOADED"));

        MockMultipartFile txtFile = new MockMultipartFile(
            "file",
            "Threat_Notes.txt",
            "text/plain",
            "Document isolation test note.".getBytes(StandardCharsets.UTF_8)
        );
        mockMvc.perform(multipart("/api/documents").file(txtFile).cookie(ownerCookie))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("UPLOADED"));

        // 2. Pagination and filtering scoped to owner
        mockMvc.perform(
                get("/api/documents")
                    .param("page", "0")
                    .param("size", "2")
                    .param("status", "UPLOADED")
                    .cookie(ownerCookie)
            )
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.totalElements").value(3))
            .andExpect(jsonPath("$.hasNext").value(true));

        mockMvc.perform(
                get("/api/documents")
                    .param("search", "architecture")
                    .param("fileType", "PDF")
                    .cookie(ownerCookie)
            )
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].id").value(pdfId.toString()));

        // Other user sees zero documents and receives 403 on owner's document
        mockMvc.perform(get("/api/documents").cookie(otherCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/documents/" + pdfId).cookie(otherCookie))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/documents/" + pdfId + "/download").cookie(otherCookie))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/documents/" + pdfId + "/versions").cookie(otherCookie))
            .andExpect(status().isForbidden());
        mockMvc.perform(
                patch("/api/documents/" + pdfId)
                    .cookie(otherCookie)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"filename\":\"Hacked.pdf\"}")
            )
            .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/documents/" + pdfId).cookie(otherCookie))
            .andExpect(status().isForbidden());

        // 3. Rename document (reject extension change, allow valid rename)
        mockMvc.perform(
                patch("/api/documents/" + pdfId)
                    .cookie(ownerCookie)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"filename\":\"Attempt.exe\"}")
            )
            .andExpect(status().isBadRequest());

        mockMvc.perform(
                patch("/api/documents/" + pdfId)
                    .cookie(ownerCookie)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"filename\":\"Q4_Architecture_Final.pdf\"}")
            )
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.filename").value("Q4_Architecture_Final.pdf"));

        // 4. Upload new version (v2) and verify v1 & v2 history and downloads
        byte[] pdfV2Bytes = "%PDF-1.7\n1 0 obj\n<< /V 2 >>\nendobj\n%%EOF".getBytes(StandardCharsets.US_ASCII);
        MockMultipartFile pdfV2 = new MockMultipartFile(
            "file",
            "Q4_Architecture_v2.pdf",
            "application/pdf",
            pdfV2Bytes
        );

        DocumentEntity beforeV2 = documentRepository.findById(pdfId).orElseThrow();
        String v1StorageKey = beforeV2.getStorageKey();

        mockMvc.perform(
                multipart("/api/documents/" + pdfId + "/versions")
                    .file(pdfV2)
                    .cookie(ownerCookie)
            )
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.currentVersion").value(2))
            .andExpect(jsonPath("$.versionCount").value(2));

        DocumentEntity afterV2 = documentRepository.findById(pdfId).orElseThrow();
        String v2StorageKey = afterV2.getStorageKey();

        mockMvc.perform(get("/api/documents/" + pdfId + "/versions").cookie(ownerCookie))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].versionNumber").value(2))
            .andExpect(jsonPath("$[1].versionNumber").value(1));

        MvcResult latestDownload = mockMvc.perform(
                get("/api/documents/" + pdfId + "/download").cookie(ownerCookie)
            )
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_PDF_VALUE))
            .andReturn();
        assertArrayEquals(pdfV2Bytes, latestDownload.getResponse().getContentAsByteArray());

        MvcResult v1Download = mockMvc.perform(
                get("/api/documents/" + pdfId + "/download")
                    .param("versionNumber", "1")
                    .cookie(ownerCookie)
            )
            .andExpect(status().isOk())
            .andReturn();
        assertArrayEquals(pdfV1Bytes, v1Download.getResponse().getContentAsByteArray());

        // 5. Delete document and verify DB + all stored version binaries are cleaned up
        mockMvc.perform(delete("/api/documents/" + pdfId).cookie(ownerCookie))
            .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/documents/" + pdfId).cookie(ownerCookie))
            .andExpect(status().isNotFound());

        assertFalse(storageService.exists(v1StorageKey));
        assertFalse(storageService.exists(v2StorageKey));
    }

    private Cookie registerAndGetCookie(String name, String email) throws Exception {
        String payload = objectMapper.writeValueAsString(
            new RegisterPayload(name, email, "Research2026", "Research2026")
        );
        MvcResult result = mockMvc.perform(
                post("/api/auth/register")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(payload)
            )
            .andExpect(status().isCreated())
            .andReturn();
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        assertFalse(body.get("user").get("userId").asText().isBlank());
        return result.getResponse().getCookie(CookieService.ACCESS_COOKIE_NAME);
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

    private record RegisterPayload(String name, String email, String password, String confirmPassword) {}
}
