# DocuLens

**Your Documents. Your Answers. Every Source Verified.**

DocuLens is an AI-powered document intelligence, semantic search, and evidence-based question-answering platform. Users upload PDF, DOCX, and TXT documents, query across single or multiple files in natural language, and receive answers backed by validated, clickable source citations that open directly to the supporting page in the original document.

---

## Core Capabilities

- **Source Traceability:** Every factual claim links to a verified document chunk, page number, and quoted passage.
- **Hallucination Control:** Explicitly refuses to fabricate answers when retrieved evidence fails relevance or faithfulness thresholds.
- **Multi-Format Ingestion:** Extracts text, page numbers, and offsets from PDF (PyMuPDF), DOCX (`python-docx`), and TXT files.
- **Hybrid Retrieval & Reranking:** Combines `BAAI/bge-small-en-v1.5` (384d) vector search in Qdrant, BM25 keyword search, and Cross-Encoder reranking.
- **Multi-Document Comparison:** Side-by-side synthesis of similarities, differences, and contradictions across selected documents.
- **Measurable Evaluation:** Empirical benchmarking across Vector-only, Vector + Rerank, and Hybrid + Rerank pipelines.

---

## System Architecture

```
[React + TypeScript + PDF.js]
             │  HTTPS / REST + HttpOnly JWT Cookie
             ▼
[Java Spring Boot Backend]  ──► [PostgreSQL 16 (Flyway)]
             │               ──► [MinIO / S3 Object Storage]
             │  Internal REST (X-Internal-Service-Key)
             ▼
[Python FastAPI AI Service] ──► [Qdrant Vector DB (doculens_chunks)]
                            ──► [Google Gemini API]
```

See [`docs/architecture.md`](docs/architecture.md) for detailed service responsibilities and data flows.

---

## Monorepo Structure

```text
doculens/
├── frontend/                  # React 19 + TypeScript + Tailwind + PDF.js SPA
├── backend/
│   └── springboot-app/        # Java 21 + Spring Boot 3 API gateway, auth, metadata
├── ai-service/                # Python 3.11 + FastAPI + LlamaIndex + Gemini + Qdrant
├── database/                  # Reference SQL schema and seed scripts
├── infrastructure/            # Docker Compose and Qdrant configuration
├── docs/                      # Architecture, API, DB design, and evaluation reports
├── PROJECT_CONTEXT.md         # Engineering invariants and 12-phase implementation checklist
├── .env.example               # Environment variable template (no secrets)
└── README.md
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, React Router, Axios, TanStack Query, Zustand, PDF.js, Vitest |
| **Main Backend** | Java 21, Spring Boot, Spring Security, Spring Data JPA, Flyway, JWT, OpenAPI/Swagger, JUnit 5, Mockito |
| **AI Microservice** | Python 3.11, FastAPI, LlamaIndex, PyMuPDF, python-docx, Sentence Transformers (`BAAI/bge-small-en-v1.5`), Cross-Encoder, Google Gemini API, Pydantic, Pytest |
| **Databases & Storage** | PostgreSQL 16, Qdrant (384d Cosine), MinIO (S3-compatible) |
| **Infrastructure** | Docker, Docker Compose, GitHub Actions |

---

## Getting Started

### Phase 2 (Frontend UI Preview)

In Phase 2, only `VITE_API_BASE_URL=/api` is required by the frontend (future backend secrets are optional and do not block frontend startup):

```bash
npm install && npm run dev
```

### Full Stack (External / Docker Deployment in Phases 3–12)

1. Copy `.env.example` to `.env` and populate credentials for provisioned services (`POSTGRES_*`, `JWT_SECRET`, `INTERNAL_SERVICE_API_KEY`, `STORAGE_PROVIDER`, optional `S3_*` when using S3/MinIO, `QDRANT_API_KEY`, `GEMINI_API_KEY`). Default development storage uses `STORAGE_PROVIDER=local` (`LOCAL_STORAGE_PATH=./data/doculens-storage`).
2. Start backing services:
   ```bash
   docker compose -f infrastructure/docker-compose.yml --env-file .env up -d postgres qdrant minio minio-init
   ```
3. Run services independently or via Docker Compose:
   ```bash
   docker compose -f infrastructure/docker-compose.yml --env-file .env up --build
   ```
