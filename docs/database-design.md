# DocuLens — Database Design

## Overview

PostgreSQL 16 serves as the relational system of record, managed via Flyway migrations (`backend/springboot-app/src/main/resources/db/migration/V1__init_schema.sql` and `V2__document_management_enhancements.sql`). All primary keys use `UUID`. Original document files are stored via `DocumentStorageService` (local filesystem in development or S3/MinIO in production, referenced by `storage_key`) and never stored as blobs in PostgreSQL.

## Tables

1. **`users`** — `user_id` (PK), `name`, `email` (unique), `password_hash`, `created_at`, `updated_at`.
2. **`documents`** — `document_id` (PK), `user_id` (FK -> `users`), `filename`, `file_type`, `mime_type`, `file_size`, `storage_key` (unique server-generated path), `checksum` (SHA-256), `status` (`UPLOADED | PROCESSING | READY | INDEXED | FAILED | DELETING`), `current_version`, `created_at`, `updated_at`.
3. **`document_versions`** — `version_id` (PK), `document_id` (FK -> `documents`), `version_number`, `storage_key`, `checksum`, `mime_type`, `file_size`, `original_filename`, `created_at`.
4. **`document_chunks`** — `chunk_id` (PK), `document_id` (FK -> `documents`), `version_id` (FK -> `document_versions`), `chunk_index`, `page_number`, `chunk_text`, `token_count`, `qdrant_point_id`, `created_at`.
5. **`conversations`** — `conversation_id` (PK), `user_id` (FK -> `users`), `title`, `created_at`, `updated_at`.
6. **`messages`** — `message_id` (PK), `conversation_id` (FK -> `conversations`), `role` (`USER | ASSISTANT`), `content`, `retrieval_metadata` (`JSONB`), `created_at`.
7. **`citations`** — `citation_id` (PK), `message_id` (FK -> `messages`), `chunk_id` (FK -> `document_chunks`), `citation_number`, `quoted_text`, `page_number`, `relevance_score`.
8. **`processing_jobs`** — `job_id` (PK), `document_id` (FK -> `documents`), `status`, `error_message`, `started_at`, `completed_at`.

## Vector Store (`doculens_chunks` in Qdrant)

- **Dimensions:** 384 (`BAAI/bge-small-en-v1.5`)
- **Distance Metric:** Cosine
- **Point ID:** UUID matching `document_chunks.qdrant_point_id`
- **Payload Fields:** `user_id`, `document_id`, `version_id`, `chunk_id`, `page_number`, `chunk_index`, `text`
