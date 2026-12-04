-- DocuLens Initial PostgreSQL Schema (Flyway V1)

CREATE TABLE users (
    user_id UUID PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_users_email ON users (email);

CREATE TABLE documents (
    document_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(16) NOT NULL,
    file_size BIGINT NOT NULL,
    storage_key VARCHAR(512) NOT NULL UNIQUE,
    checksum VARCHAR(64) NOT NULL,
    status VARCHAR(24) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_documents_user_checksum UNIQUE (user_id, checksum)
);

CREATE INDEX idx_documents_user_status ON documents (user_id, status);

CREATE TABLE document_versions (
    version_id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents (document_id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    storage_key VARCHAR(512) NOT NULL,
    checksum VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT uq_document_version UNIQUE (document_id, version_number)
);

CREATE TABLE document_chunks (
    chunk_id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents (document_id) ON DELETE CASCADE,
    version_id UUID NOT NULL REFERENCES document_versions (version_id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    page_number INTEGER NOT NULL,
    chunk_text TEXT NOT NULL,
    token_count INTEGER NOT NULL,
    qdrant_point_id UUID NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_chunks_document_page ON document_chunks (document_id, page_number);

CREATE TABLE conversations (
    conversation_id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_conversations_user_updated ON conversations (user_id, updated_at DESC);

CREATE TABLE conversation_documents (
    conversation_id UUID NOT NULL REFERENCES conversations (conversation_id) ON DELETE CASCADE,
    document_id UUID NOT NULL REFERENCES documents (document_id) ON DELETE CASCADE,
    PRIMARY KEY (conversation_id, document_id)
);

CREATE TABLE messages (
    message_id UUID PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations (conversation_id) ON DELETE CASCADE,
    role VARCHAR(24) NOT NULL,
    content TEXT NOT NULL,
    retrieval_metadata TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_messages_conversation_created ON messages (conversation_id, created_at);

CREATE TABLE citations (
    citation_id UUID PRIMARY KEY,
    message_id UUID NOT NULL REFERENCES messages (message_id) ON DELETE CASCADE,
    chunk_id UUID NOT NULL REFERENCES document_chunks (chunk_id) ON DELETE CASCADE,
    citation_number INTEGER NOT NULL,
    quoted_text TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    relevance_score DOUBLE PRECISION NOT NULL
);

CREATE INDEX idx_citations_message ON citations (message_id);

CREATE TABLE processing_jobs (
    job_id UUID PRIMARY KEY,
    document_id UUID NOT NULL REFERENCES documents (document_id) ON DELETE CASCADE,
    status VARCHAR(24) NOT NULL,
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_jobs_document_started ON processing_jobs (document_id, started_at DESC);
