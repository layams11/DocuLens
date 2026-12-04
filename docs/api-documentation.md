# DocuLens — API Specification (Blueprint)

> This specification defines the REST API contracts to be implemented across Phases 3–11.

## 1. Public Backend API (Spring Boot — `/api/*`)

### Authentication
- `POST /api/auth/register` — Register user (name, email, password, confirmPassword)
- `POST /api/auth/login` — Authenticate and issue JWT (HttpOnly cookie)
- `POST /api/auth/logout` — Clear authentication cookie / invalidate session
- `GET /api/auth/me` — Retrieve authenticated user profile

### Documents (Implemented in Phase 4)
- `POST /api/documents` — Multipart upload (PDF, DOCX, TXT) with extension, MIME, and magic-byte/structure validation, configurable max size (default 25 MB), SHA-256 deduplication, server-side UUID storage keys, and optional `documentId` parameter for uploading a new version
- `POST /api/documents/{id}/versions` — Upload a new version of an existing owned document while preserving prior version binaries
- `GET /api/documents` — Paginated and filtered list (`search`, `status`, `fileType`, `page`, `size`, `sortBy`, `sortDir`) scoped to the authenticated user
- `GET /api/documents/{id}` — Get owned document metadata, MIME type, current version, version count, checksum, and status
- `PATCH /api/documents/{id}` — Rename or update supported metadata for an owned document
- `DELETE /api/documents/{id}` — Delete an owned document, its version history, and associated stored binaries
- `GET /api/documents/{id}/download` — Stream original document bytes (or specific `?versionNumber=`) with ownership check and safe `Content-Disposition`
- `GET /api/documents/{id}/versions` — Retrieve document version history ordered newest first
- `POST /api/documents/{id}/reindex` — *(Phase 5–6)* Re-run extraction, chunking, and vector indexing
- `GET /api/documents/{id}/status` — *(Phase 5–6)* Poll current processing job status

### Conversations & Chat
- `POST /api/conversations` — Create conversation scoped to selected documents
- `GET /api/conversations` — List user conversations
- `GET /api/conversations/{id}` — Get conversation details
- `PATCH /api/conversations/{id}` — Rename or update conversation metadata
- `DELETE /api/conversations/{id}` — Delete conversation and messages
- `POST /api/chat/ask` — Submit natural-language question for grounded RAG answer
- `GET /api/conversations/{id}/messages` — List messages and validated citations
- `POST /api/chat/{messageId}/regenerate` — Re-run retrieval and generation for a message

### Citations
- `GET /api/messages/{id}/citations` — Retrieve validated citations for a message
- `GET /api/citations/{id}/source` — Resolve citation to document ID, page number, and highlight offsets

### Search & Comparison
- `POST /api/search` — Semantic, keyword, or hybrid search with filters
- `POST /api/documents/compare` — Compare 2+ authorized documents on a research prompt

### Dashboard & Analytics
- `GET /api/dashboard/overview` — Document, conversation, and question counts
- `GET /api/dashboard/activity` — Recent documents, conversations, and indexing jobs
- `GET /api/dashboard/ai-metrics` — Retrieval/generation latency, citation validation rate, insufficient-evidence rate

---

## 2. Internal AI Microservice API (FastAPI — `/internal/*`)

All `/internal/*` routes require `X-Internal-Service-Key` header validation.

- `POST /internal/ingestion` — Extract, chunk, embed, and index document in Qdrant
- `GET /internal/ingestion/{job_id}` — Check ingestion pipeline status
- `DELETE /internal/documents/{document_id}` — Delete all Qdrant vectors for a document
- `POST /internal/query` — Execute RAG pipeline (retrieve, rerank, generate, verify citations)
- `POST /internal/search` — Execute semantic, keyword, or hybrid search
- `POST /internal/compare` — Execute per-document retrieval and structured multi-doc comparison
- `POST /internal/reindex/{document_id}` — Purge existing vectors and re-ingest document
- `GET /health` — Service, embedding model, and Qdrant connectivity health check
