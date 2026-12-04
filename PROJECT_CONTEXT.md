# PROJECT_CONTEXT.md — DocuLens

## 1. Project Identity
- **Project Name:** DocuLens
- **Category:** AI-Powered Document Intelligence, Semantic Search, and Evidence-Based Question Answering
- **Core Differentiator:** Verifiable Source Traceability — every factual claim in an AI-generated answer is linked to a validated passage (`document_id`, `chunk_id`, `page_number`, `quoted_text`) and opens directly to the cited page in the source viewer. When evidence is insufficient, the system explicitly states so rather than fabricating answers.

## 2. Finalized Technology Stack
- **Frontend (`frontend/`):** React 19, TypeScript, Tailwind CSS, React Router, Axios, TanStack Query, Zustand, PDF.js (`pdfjs-dist`), Lucide Icons, Vitest + React Testing Library.
- **Main Backend (`backend/springboot-app/`):** Java 21, Spring Boot 3.4, Spring Security, Spring Data JPA, PostgreSQL, Flyway, JWT Authentication (with HttpOnly cookie support), OpenAPI / Swagger (`springdoc-openapi`), S3-compatible client (MinIO), JUnit 5 + Mockito.
- **AI Microservice (`ai-service/`):** Python 3.11+, FastAPI, LlamaIndex, PyMuPDF, python-docx, Sentence Transformers (`BAAI/bge-small-en-v1.5`, 384 dims), Cross-Encoder reranking (`cross-encoder/ms-marco-MiniLM-L-6-v2`), BM25 hybrid retrieval, Google Gemini API (`google-genai`), Qdrant client, Pydantic v2, Pytest.
- **Data & Storage:**
  - **PostgreSQL 16:** Relational persistence (`users`, `documents`, `document_versions`, `document_chunks`, `conversations`, `messages`, `citations`, `processing_jobs`).
  - **Qdrant:** Vector database (`doculens_chunks`, 384 dimensions, Cosine distance, UUID point IDs).
  - **MinIO / S3:** Original document binary storage (binaries are never stored in PostgreSQL).
- **Infrastructure:** Docker, Docker Compose, GitHub Actions CI/CD.

## 3. Architectural & Security Invariants
1. **Strict Communication Boundary:** `React -> Spring Boot -> FastAPI -> Qdrant / Gemini`.
2. **Public vs. Internal Surface:** Spring Boot is the only public-facing backend. FastAPI accepts requests only with authenticated internal service credentials (`X-Internal-Service-Key`).
3. **Zero Secret Exposure:** Never expose database credentials, Gemini API keys, S3 secret keys, or Qdrant credentials to the frontend.
4. **Authorization First:** Every document search, retrieval, comparison, and PDF source view must be scoped to authenticated user-owned (or explicitly authorized) `document_id` lists validated by Spring Boot before calling FastAPI.
5. **Citation Verification:** Never display LLM-generated citations without validating `document_id`, `chunk_id`, `page_number`, and passage alignment against actual retrieved chunks.
6. **Prompt Injection Defense:** Retrieved document text is treated strictly as untrusted data inside system-isolated context blocks, never as instructions.
7. **Embedding Consistency:** Collection `doculens_chunks` exclusively uses 384-dimensional vectors from `BAAI/bge-small-en-v1.5`.

---

## 4. Runtime & Environment Verification (Google AI Studio Build Mode)

Verified container capabilities in the current Google AI Studio environment:
- **Node.js (`v22.23.5`) & npm (`10.9.9`):** Available natively. Supports the React + TypeScript + Vite frontend on port `3000`.
- **Java / Maven / Gradle (`java`, `mvn`, `gradle`):** Not installed in this container. `backend/springboot-app/` requires external/Docker deployment (e.g., Cloud Run, Railway, Render, or local JDK 21 + Docker Compose).
- **Python FastAPI (`python3 3.11.2`, `pip3` missing):** `python3` binary is present, but `pip` and ML/PDF native dependencies (`PyMuPDF`, `sentence-transformers`, `torch`, `uvicorn`) are not installed; Docker is also unavailable. `ai-service/` requires external container deployment or local Python/Docker setup.
- **Databases & Object Storage (`postgres`, `qdrant`, `minio`, `docker`):** None of these binaries or services are installed or running in this container.
- **Phase 2 Environment Variable Policy:**
  - **Frontend Required:** `VITE_API_BASE_URL` (defaults to `/api`, non-secret).
  - **Server-Side Auto-Injected:** `APP_URL` and `GEMINI_API_KEY` are auto-injected by AI Studio (`GEMINI_API_KEY` is reserved strictly for server-side use in Phase 7+).
  - **Optional / Deferred (Phases 3–12):** PostgreSQL, Spring Boot JWT/internal keys, MinIO/S3, Qdrant, and FastAPI tuning variables are optional and never block frontend startup.
  - **Preview vs. Backend Distinction:** Phase 2 provides interactive client-side preview state with explicit visual indicators distinguishing local UI simulation from live backend API integration.

---

## 5. Implementation Checklist (12 Phases)

### Phase 1: Project Initialization & Architecture
- [x] Inspect initial project directory and available system runtimes
- [x] Configure root application metadata (`metadata.json`, `index.html`)
- [x] Create monorepo directory structure (`frontend/`, `backend/springboot-app/`, `ai-service/`, `database/`, `infrastructure/`, `docs/`)
- [x] Document system architecture and service responsibilities (`docs/architecture.md`)
- [x] Create `PROJECT_CONTEXT.md` with invariants, runtime verification, and 12-phase checklist
- [x] Create `README.md` with setup, architecture, and run commands
- [x] Create `.env.example` and update `.gitignore`
- [x] Create initial `infrastructure/docker-compose.yml` and `infrastructure/qdrant/config.yaml`
- [x] Configure initial dependency manifests (`frontend/package.json`, `backend/springboot-app/pom.xml`, `ai-service/requirements.txt`)
- [x] Complete pre-Phase 2 environment & runtime capability review and align branding to DocuLens

### Phase 2: Frontend UI & Navigation
- [x] Configure Tailwind theme (deep navy, crisp white, restrained blue accents, research typography)
- [x] Implement React Router structure and protected route guards
- [x] Build professional SaaS Landing Page (10 required sections)
- [x] Build Authentication pages (Login & Register with validation)
- [x] Build Application Shell (Sidebar + Top Navigation)
- [x] Implement views for Overview Dashboard, My Documents, Document Details, AI Research Chat, Search, Document Comparison, Analytics, Settings, and Source Viewer
- [x] Configure Zustand state stores, Axios interceptors, TanStack Query client, and non-blocking env validation (`VITE_API_BASE_URL=/api`)

### Phase 3: Spring Boot Backend & Authentication
- [x] Configure PostgreSQL & Flyway migrations (`V1__init_schema.sql`)
- [x] Implement JPA entities (`User`, `Document`, `DocumentVersion`, `DocumentChunk`, `Conversation`, `Message`, `Citation`, `ProcessingJob`)
- [x] Implement Spring Security, BCrypt password hashing, JWT generation & HttpOnly cookie strategy
- [x] Implement Auth REST endpoints (`/api/auth/register`, `/login`, `/refresh`, `/logout`, `/me`)
- [x] Configure CORS, rate limiting, global exception handling, OpenAPI/Swagger, Dockerfile, and JUnit/MockMvc tests

### Phase 4: Document Upload & Management
- [x] Implement `DocumentStorageService` abstraction (`LocalDocumentStorageService` for dev with path confinement, `S3DocumentStorageService` for MinIO/S3 in production)
- [x] Implement SHA-256 checksum deduplication and extension + MIME + magic-byte/structure validation (PDF, DOCX, TXT)
- [x] Implement Document REST APIs (`POST/GET/PATCH/DELETE /api/documents`, `/{id}/download`, `/{id}/versions`, `POST /{id}/versions`) with pagination and filtering
- [x] Implement strict ownership verification and versioning on every document endpoint
- [x] Connect frontend drag-and-drop multi-file uploader, upload progress, rename, delete confirmation, pagination, download, and version history UI

### Phase 5: Python Document Extraction & Chunking
- [ ] Scaffold FastAPI service with internal service-key middleware and `/health` endpoint
- [ ] Implement S3/MinIO document fetcher in Python
- [ ] Implement PyMuPDF PDF extractor preserving page numbers and character offsets
- [ ] Implement `python-docx` and UTF-8 TXT extractors
- [ ] Implement LlamaIndex configurable chunking (~500 tokens, ~75 overlap) with metadata preservation
- [ ] Handle empty, corrupted, encrypted, and unsupported files explicitly

### Phase 6: Sentence Transformers & Qdrant Vector Database
- [ ] Load `BAAI/bge-small-en-v1.5` (384d) efficiently with batch encoding and dimension checks
- [ ] Initialize Qdrant collection `doculens_chunks` (384d, Cosine, UUID point IDs)
- [ ] Implement vector insertion, user/document metadata filtering, deletion, and health checks
- [ ] Persist `document_chunks` in PostgreSQL and verify indexing before setting status `INDEXED`

### Phase 7: LlamaIndex & Gemini RAG Pipeline
- [ ] Implement `/internal/query` endpoint in FastAPI
- [ ] Implement top-10 vector retrieval and context assembly
- [ ] Integrate Google Gemini API via server-side environment variables with strict grounding system prompt
- [ ] Parse and enforce structured JSON output (`answer`, `evidence_found`, `citations`, `limitations`)
- [ ] Implement insufficient-evidence detection and fallback messaging

### Phase 8: Citation Validation & PDF Highlighting
- [ ] Implement server-side citation verification against retrieved chunks
- [ ] Persist validated citations in PostgreSQL (`citations` table)
- [ ] Implement `/api/messages/{id}/citations` and `/api/citations/{id}/source`
- [ ] Connect PDF.js viewer with live backend document streaming and bounding-box highlighting

### Phase 9: Chat History & Advanced Search
- [ ] Implement Conversation & Chat APIs (`/api/conversations`, `/api/chat/ask`, `/regenerate`)
- [ ] Implement context-aware follow-up resolution using original documents as truth
- [ ] Implement `/api/search` supporting Semantic, Keyword, and Hybrid search with filters

### Phase 10: Hybrid Retrieval & Reranking
- [ ] Implement BM25 keyword retrieval alongside Qdrant semantic search
- [ ] Implement reciprocal rank / score fusion
- [ ] Integrate Cross-Encoder reranking to select top 3–5 passages

### Phase 11: Document Comparison & Analytics
- [ ] Implement `/api/documents/compare` and `/internal/compare` for multi-document evidence synthesis
- [ ] Connect comparison UI to live backend APIs
- [ ] Implement `/api/dashboard/overview`, `/activity`, and `/ai-metrics` backed by real queries
- [ ] Connect Analytics Dashboard charts and performance cards to real telemetry

### Phase 12: Testing, Evaluation, Docker & Deployment
- [ ] Create 50–100 question manually verified evaluation dataset
- [ ] Benchmark Vector-only vs. Vector+Rerank vs. Hybrid+Rerank (`Recall@K`, `Precision@K`, `MRR`, `nDCG`, Faithfulness, Citation Precision, Latency)
- [ ] Publish actual measured results in `docs/evaluation-report.md`
- [ ] Complete JUnit/Mockito, Pytest, Vitest/RTL, and E2E test suites
- [ ] Finalize Dockerfiles, Docker Compose, and GitHub Actions CI/CD workflow
