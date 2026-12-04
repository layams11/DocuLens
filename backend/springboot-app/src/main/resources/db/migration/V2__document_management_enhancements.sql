-- DocuLens Phase 4 Document Management Schema Enhancements (Flyway V2)

ALTER TABLE documents
    ADD COLUMN mime_type VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream';

ALTER TABLE documents
    ADD COLUMN current_version INTEGER NOT NULL DEFAULT 1;

CREATE INDEX idx_documents_user_created ON documents (user_id, created_at DESC);
CREATE INDEX idx_documents_user_filename ON documents (user_id, filename);

ALTER TABLE document_versions
    ADD COLUMN mime_type VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream';

ALTER TABLE document_versions
    ADD COLUMN file_size BIGINT NOT NULL DEFAULT 0;

ALTER TABLE document_versions
    ADD COLUMN original_filename VARCHAR(255);

CREATE INDEX idx_doc_versions_doc_num ON document_versions (document_id, version_number DESC);
