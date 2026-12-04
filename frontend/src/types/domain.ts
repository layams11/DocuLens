export type DocumentFileType = 'PDF' | 'DOCX' | 'TXT';

export type DocumentStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'READY'
  | 'INDEXED'
  | 'FAILED'
  | 'DELETING';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  authMode: 'preview-local' | 'backend-jwt';
}

export interface DocumentPageContent {
  pageNumber: number;
  title?: string;
  paragraphs: string[];
}

export interface DocumentChunkPreview {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: number;
  tokenCount: number;
  text: string;
}

export interface ProcessingJobRecord {
  jobId: string;
  status: DocumentStatus;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface DocumentVersionItem {
  versionId: string;
  documentId: string;
  versionNumber: number;
  originalFilename?: string | null;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  createdAt: string;
  localFileUrl?: string;
}

export interface DocumentItem {
  id: string;
  filename: string;
  fileType: DocumentFileType;
  mimeType?: string;
  fileSizeBytes: number;
  pageCount: number;
  chunkCount: number;
  checksumSha256: string;
  status: DocumentStatus;
  currentVersion?: number;
  versionCount?: number;
  uploadedAt: string;
  updatedAt?: string;
  lastIndexedAt?: string;
  errorMessage?: string;
  isSample?: boolean;
  sourceMode?: 'backend' | 'preview';
  localFileUrl?: string;
  pages: DocumentPageContent[];
  chunks: DocumentChunkPreview[];
  jobs: ProcessingJobRecord[];
  versions?: DocumentVersionItem[];
}

export interface DocumentListQuery {
  search?: string;
  status?: DocumentStatus | 'ALL';
  fileType?: DocumentFileType | 'ALL';
  page?: number;
  size?: number;
  sortBy?: 'createdAt' | 'updatedAt' | 'filename' | 'fileSize' | 'status';
  sortDir?: 'asc' | 'desc';
}

export interface DocumentPageResult {
  items: DocumentItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  sourceMode: 'backend' | 'preview';
}

export interface Citation {
  id: string;
  citationNumber: number;
  documentId: string;
  documentName: string;
  chunkId: string;
  pageNumber: number;
  quotedText: string;
  relevanceScore: number;
  verified: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  evidenceFound?: boolean;
  limitations?: string;
  citations: Citation[];
  retrievalLatencyMs?: number;
  generationLatencyMs?: number;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type SearchMode = 'SEMANTIC' | 'KEYWORD' | 'HYBRID';

export interface SearchResultItem {
  id: string;
  documentId: string;
  documentName: string;
  fileType: DocumentFileType;
  pageNumber: number;
  chunkId: string;
  passage: string;
  score: number;
  matchedTerms: string[];
}

export interface ComparisonFinding {
  topic: string;
  summary: string;
  citations: Citation[];
}

export interface ComparisonDocumentEvidence {
  documentId: string;
  documentName: string;
  relevantPassages: Citation[];
}

export interface ComparisonReport {
  id: string;
  prompt: string;
  documentIds: string[];
  similarities: ComparisonFinding[];
  differences: ComparisonFinding[];
  contradictions: ComparisonFinding[];
  byDocument: ComparisonDocumentEvidence[];
  insufficientEvidence?: string;
  generatedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  kind: 'info' | 'success' | 'error';
}

export interface SourceViewerTarget {
  documentId: string;
  pageNumber: number;
  highlightText?: string;
  citationNumber?: number;
}
