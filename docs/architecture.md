# DocuLens — System Architecture & Service Responsibilities

## 1. Architectural Overview

DocuLens is structured as a three-tier modular monorepo with strict separation of concerns between presentation, security/persistence orchestration, and AI/retrieval compute:

```text
┌─────────────────────────┐
│     React Frontend      │  Port 3000 / 5173
│  TS • Tailwind • PDF.js │
└───────────┬─────────────┘
            │ HTTPS / REST (JWT via HttpOnly Cookie / Bearer)
            ▼
┌─────────────────────────┐       ┌──────────────────────────┐
│   Spring Boot Backend   │──────▶│      PostgreSQL 16       │
│  Java 21 • Security •   │       │  Metadata • Chat • Jobs  │
│     JPA • Flyway        │──────▶├──────────────────────────┤
└───────────┬─────────────┘       │   MinIO / S3 Storage     │
            │                     │  Original Document Files │
            │ Internal HTTP       └────────────▲─────────────┘
            │ (X-Internal-Service-Key)         │ Fetch Binary
            ▼                                  │
┌─────────────────────────┐                    │
│  FastAPI AI Service     │────────────────────┘
│  LlamaIndex • PyMuPDF • │──────▶┌──────────────────────────┐
│  BGE-small • Reranker   │       │     Qdrant Vector DB     │
└───────────┬─────────────┘       │  doculens_chunks (384d)  │
            │                     └──────────────────────────┘
            │ Server-Side API Key
            ▼
┌─────────────────────────┐
│    Google Gemini API    │
└─────────────────────────┘
```

---

## 2. Service Responsibilities

### Service 1: React Frontend (`frontend/`)
- **Primary Role:** Research-grade single-page application for document management, conversational QA, semantic search, document comparison, PDF source inspection, and analytics.
- **Responsibilities:**
  - Landing page and authentication flows (Register, Login, Profile, Session handling).
  - Protected dashboard with overview metrics and recent activity.
  - Multi-file drag-and-drop uploader with client-side MIME/size pre-validation and progress tracking.
  - Conversational AI research workspace with markdown rendering, clickable citation cards, copy/regenerate actions, and document scoping.
  - Dedicated Semantic / Keyword / Hybrid search console with facet filters.
  - Multi-document comparison workspace with side-by-side evidence attribution.
  - PDF.js document viewer capable of jumping to cited pages and highlighting supporting passages.
  - Analytics dashboard rendering retrieval latency, citation validation rates, and document health.
- **Security Rule:** Never stores or receives database credentials, Gemini API keys, Qdrant keys, or S3 secrets.

### Service 2: Java Spring Boot Backend (`backend/springboot-app/`)
- **Primary Role:** Public-facing application gateway, system-of-record manager, and authorization enforcer.
- **Responsibilities:**
  - User registration, login, logout, BCrypt/Argon2 password hashing, JWT issuance/validation, and HttpOnly cookie session management.
  - Strict document ownership and workspace authorization checks on every API call.
  - File upload orchestration: extension, MIME, and magic-byte/structure validation (`FileValidationService`), SHA-256 checksum deduplication, version tracking (`document_versions`), configurable max upload size, and streaming binaries via `DocumentStorageService` (`local` filesystem for development, `s3`/MinIO for production).
  - Relational state management in PostgreSQL via Spring Data JPA and Flyway migrations.
  - Dispatching authenticated internal requests to the Python FastAPI AI microservice with pre-authorized `document_id` lists.
  - Persisting chat messages, verified citations, and retrieval/generation latency telemetry.
  - Rate limiting, CORS policy enforcement, sanitized error responses, and OpenAPI/Swagger documentation.

### Service 3: Python FastAPI AI Microservice (`ai-service/`)
- **Primary Role:** Internal-only document ingestion, vector indexing, retrieval, reranking, grounded generation, and evaluation engine.
- **Responsibilities:**
  - Authenticating internal calls from Spring Boot via shared service token (`X-Internal-Service-Key`).
  - Retrieving raw files from MinIO/S3 by `storage_key`.
  - Format-specific text extraction: PyMuPDF (preserving page numbers & character offsets), `python-docx`, and UTF-8 TXT.
  - Explicit handling of corrupted, empty, password-protected, or unreadable documents.
  - Configurable LlamaIndex chunking (default ~500 tokens, ~75 overlap) preserving chunk/page/version metadata.
  - Batch embedding generation using `BAAI/bge-small-en-v1.5` (384 dimensions) with dimension verification.
  - Managing Qdrant `doculens_chunks` collection (Cosine similarity, UUID point IDs, mandatory `user_id` & `document_id` payload filters).
  - Retrieval pipelines: Vector-only, Hybrid (Qdrant Semantic + BM25), and Cross-Encoder reranking (top 10 candidates narrowed to 3–5 passages).
  - Grounded answer generation via Google Gemini API using strict JSON schema (`answer`, `evidence_found`, `citations`, `limitations`) and prompt-injection-resistant context framing.
  - Server-side citation verification against retrieved chunks before returning responses to Spring Boot.

### Data & Storage Layer
- **PostgreSQL 16:** Transactional metadata, user accounts, chunk text & Qdrant point references, chat history, citations, and job statuses.
- **Qdrant:** Vector index (`doculens_chunks`, 384d, Cosine) filtered by `user_id` and authorized `document_id`s.
- **MinIO (S3-compatible):** Immutable object storage for uploaded PDF, DOCX, and TXT files.
