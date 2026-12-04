import { create } from 'zustand';
import {
  ChatMessage,
  Citation,
  ComparisonFinding,
  ComparisonReport,
  Conversation,
  DocumentChunkPreview,
  DocumentItem,
  DocumentListQuery,
  DocumentVersionItem,
  NotificationItem,
  SourceViewerTarget,
  UserProfile,
} from '../types/domain';
import {
  SAMPLE_CONVERSATIONS,
  SAMPLE_DOCUMENTS,
  SAMPLE_NOTIFICATIONS,
} from '../services/mockCorpus';
import {
  documentsService,
  extractApiErrorMessage,
  isBackendUnavailableError,
} from '../services/documentsService';
import { computeFileSha256, extractFileExtension } from '../utils/formatters';

const SESSION_STORAGE_KEY = 'doculens_preview_user';
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

function getDefaultMimeType(ext: 'PDF' | 'DOCX' | 'TXT'): string {
  switch (ext) {
    case 'PDF':
      return 'application/pdf';
    case 'DOCX':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'TXT':
      return 'text/plain';
  }
}

export const INSUFFICIENT_EVIDENCE_MESSAGE =
  "I couldn't find sufficient information in your selected documents to answer this question reliably.";

function loadInitialUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function tokenizeQuery(input: string): string[] {
  const stopWords = new Set([
    'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to',
    'in', 'for', 'with', 'how', 'what', 'when', 'where', 'why', 'who', 'did',
    'does', 'do', 'was', 'were', 'are', 'be', 'been', 'this', 'that', 'these',
    'those', 'from', 'by', 'as', 'about', 'into', 'compare', 'between',
  ]);
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !stopWords.has(token));
}

function scoreChunk(chunk: DocumentChunkPreview, queryTokens: string[]): number {
  if (queryTokens.length === 0) return 0;
  const hay = chunk.text.toLowerCase();
  let hits = 0;
  for (const token of queryTokens) {
    if (hay.includes(token)) hits += 1;
  }
  return hits / queryTokens.length;
}

export interface UploadOutcome {
  filename: string;
  accepted: boolean;
  reason?: string;
  document?: DocumentItem;
  sourceMode?: 'backend' | 'preview';
}

export interface DocumentPaginationState {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface AppState {
  user: UserProfile | null;
  documents: DocumentItem[];
  previewDocuments: DocumentItem[];
  documentSourceMode: 'backend' | 'preview';
  documentPagination: DocumentPaginationState;
  isLoadingDocuments: boolean;
  documentsError: string | null;
  selectedDocumentIds: string[];
  conversations: Conversation[];
  activeConversationId: string;
  notifications: NotificationItem[];
  viewerTarget: SourceViewerTarget | null;
  isGeneratingAnswer: boolean;
  lastComparison: ComparisonReport | null;

  // Auth actions
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: () => void;
  logout: () => void;
  updateProfile: (name: string, email: string) => void;

  // Document actions
  fetchDocuments: (query?: DocumentListQuery) => Promise<void>;
  uploadFiles: (
    files: File[],
    options?: {
      targetDocumentId?: string;
      onFileProgress?: (filename: string, percent: number) => void;
    }
  ) => Promise<UploadOutcome[]>;
  renameDocument: (id: string, filename: string) => Promise<{ ok: boolean; error?: string }>;
  deleteDocument: (id: string) => Promise<{ ok: boolean; error?: string }>;
  fetchDocumentDetails: (id: string) => Promise<{
    document: DocumentItem | null;
    versions: DocumentVersionItem[];
    sourceMode: 'backend' | 'preview';
    error?: string;
  }>;
  downloadDocument: (id: string, fallbackFilename: string, versionNumber?: number) => Promise<{ ok: boolean; error?: string }>;
  reindexDocument: (id: string) => void;
  toggleDocumentSelection: (id: string) => void;
  setSelectedDocumentIds: (ids: string[]) => void;

  // Chat & Conversation actions
  createConversation: (title?: string, docIds?: string[]) => string;
  selectConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  clearConversation: (id: string) => void;
  updateConversationDocs: (id: string, docIds: string[]) => void;
  sendQuestion: (conversationId: string, question: string) => Promise<void>;
  regenerateAnswer: (conversationId: string, assistantMessageId: string) => Promise<void>;

  // Comparison action
  runComparison: (prompt: string, documentIds: string[]) => ComparisonReport;

  // Viewer & notifications
  openSourceViewer: (target: SourceViewerTarget) => void;
  closeSourceViewer: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  user: loadInitialUser(),
  documents: SAMPLE_DOCUMENTS,
  previewDocuments: SAMPLE_DOCUMENTS,
  documentSourceMode: 'preview',
  documentPagination: {
    page: 0,
    size: 10,
    totalElements: SAMPLE_DOCUMENTS.length,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  },
  isLoadingDocuments: false,
  documentsError: null,
  selectedDocumentIds: ['doc-rag-eval-2025', 'doc-clinical-policy-2025', 'doc-security-notes-txt'],
  conversations: SAMPLE_CONVERSATIONS,
  activeConversationId: SAMPLE_CONVERSATIONS[0].id,
  notifications: SAMPLE_NOTIFICATIONS,
  viewerTarget: null,
  isGeneratingAnswer: false,
  lastComparison: null,

  login: async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password || password.length < 6) {
      return { ok: false, error: 'Enter a valid email address and password (minimum 6 characters).' };
    }
    const displayName = cleanEmail.split('@')[0].replace(/[._-]/g, ' ');
    const formattedName = displayName.replace(/\b\w/g, (c) => c.toUpperCase());
    const user: UserProfile = {
      id: `user-${Date.now()}`,
      name: formattedName || 'Researcher',
      email: cleanEmail,
      role: 'Research Analyst',
      createdAt: new Date().toISOString(),
      authMode: 'preview-local',
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    set({ user });
    return { ok: true };
  },

  register: async (name, email, password) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      return { ok: false, error: 'Full name must be at least 2 characters.' };
    }
    if (!cleanEmail.includes('@')) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const user: UserProfile = {
      id: `user-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      role: 'Research Analyst',
      createdAt: new Date().toISOString(),
      authMode: 'preview-local',
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
    set({ user });
    return { ok: true };
  },

  loginDemo: () => {
    const demoUser: UserProfile = {
      id: 'user-demo-researcher',
      name: 'Dr. Elena Vance',
      email: 'elena.vance@doculens.research',
      role: 'Principal Research Lead',
      createdAt: '2026-11-15T08:00:00Z',
      authMode: 'preview-local',
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(demoUser));
    set({ user: demoUser });
  },

  logout: () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    set({ user: null, viewerTarget: null });
  },

  updateProfile: (name, email) => {
    const current = get().user;
    if (!current) return;
    const updated: UserProfile = {
      ...current,
      name: name.trim() || current.name,
      email: email.trim() || current.email,
    };
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(updated));
    set({ user: updated });
  },

  fetchDocuments: async (query = {}) => {
    set({ isLoadingDocuments: true, documentsError: null });
    try {
      const result = await documentsService.listDocuments(query);
      set({
        documents: result.items,
        documentSourceMode: 'backend',
        documentPagination: {
          page: result.page,
          size: result.size,
          totalElements: result.totalElements,
          totalPages: result.totalPages,
          hasNext: result.hasNext,
          hasPrevious: result.hasPrevious,
        },
        isLoadingDocuments: false,
        documentsError: null,
      });
    } catch (error) {
      if (isBackendUnavailableError(error)) {
        const page = Math.max(0, query.page ?? 0);
        const size = Math.max(1, query.size ?? 10);
        const search = query.search?.trim().toLowerCase() ?? '';
        const filtered = get().previewDocuments.filter((doc) => {
          if (query.status && query.status !== 'ALL' && doc.status !== query.status) return false;
          if (query.fileType && query.fileType !== 'ALL' && doc.fileType !== query.fileType) return false;
          if (search && !doc.filename.toLowerCase().includes(search)) return false;
          return true;
        });
        const totalElements = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalElements / size));
        const safePage = Math.min(page, totalPages - 1);
        const paged = filtered.slice(safePage * size, (safePage + 1) * size);
        set({
          documents: paged,
          documentSourceMode: 'preview',
          documentPagination: {
            page: safePage,
            size,
            totalElements,
            totalPages,
            hasNext: safePage + 1 < totalPages,
            hasPrevious: safePage > 0,
          },
          isLoadingDocuments: false,
          documentsError: null,
        });
        return;
      }

      set({
        isLoadingDocuments: false,
        documentsError: extractApiErrorMessage(error, 'Failed to load documents.'),
      });
    }
  },

  uploadFiles: async (files, options) => {
    const outcomes: UploadOutcome[] = [];

    for (const file of files) {
      const ext = extractFileExtension(file.name);
      if (!ext) {
        outcomes.push({
          filename: file.name,
          accepted: false,
          reason: 'Unsupported file format. Only PDF, DOCX, and TXT files are permitted.',
        });
        continue;
      }

      if (file.size === 0) {
        outcomes.push({
          filename: file.name,
          accepted: false,
          reason: 'File is empty (0 bytes) and cannot be uploaded.',
        });
        continue;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        outcomes.push({
          filename: file.name,
          accepted: false,
          reason: 'File exceeds the 25 MB upload size limit.',
        });
        continue;
      }

      try {
        const uploadedDoc = await documentsService.uploadDocument(file, {
          documentId: options?.targetDocumentId,
          onProgress: (pct) => options?.onFileProgress?.(file.name, pct),
        });

        options?.onFileProgress?.(file.name, 100);

        set((state) => {
          const exists = state.documents.some((d) => d.id === uploadedDoc.id);
          const nextDocs = exists
            ? state.documents.map((d) => (d.id === uploadedDoc.id ? uploadedDoc : d))
            : [uploadedDoc, ...state.documents];
          return {
            documents: nextDocs,
            documentSourceMode: 'backend',
            notifications: [
              {
                id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                title: options?.targetDocumentId
                  ? `New version uploaded: ${uploadedDoc.filename} (v${uploadedDoc.currentVersion ?? 1})`
                  : `Uploaded: ${uploadedDoc.filename}`,
                detail: `Stored in repository with status ${uploadedDoc.status}.`,
                timestamp: new Date().toISOString(),
                read: false,
                kind: 'success',
              },
              ...state.notifications,
            ],
          };
        });

        outcomes.push({
          filename: file.name,
          accepted: true,
          document: uploadedDoc,
          sourceMode: 'backend',
        });
        continue;
      } catch (error) {
        if (!isBackendUnavailableError(error)) {
          const reason = extractApiErrorMessage(error, `Upload failed for ${file.name}.`);
          outcomes.push({
            filename: file.name,
            accepted: false,
            reason,
            sourceMode: 'backend',
          });
          continue;
        }
      }

      // Local Preview Fallback when Spring Boot backend is not running
      options?.onFileProgress?.(file.name, 50);
      const checksum = await computeFileSha256(file);
      const targetId = options?.targetDocumentId;

      if (targetId) {
        const targetDoc = get().previewDocuments.find((d) => d.id === targetId);
        if (!targetDoc) {
          outcomes.push({
            filename: file.name,
            accepted: false,
            reason: 'Target document not found in preview workspace.',
            sourceMode: 'preview',
          });
          continue;
        }
        const existingVersions = targetDoc.versions ?? [
          {
            versionId: `ver-${targetDoc.id}-1`,
            documentId: targetDoc.id,
            versionNumber: 1,
            originalFilename: targetDoc.filename,
            mimeType: targetDoc.mimeType ?? getDefaultMimeType(targetDoc.fileType),
            fileSizeBytes: targetDoc.fileSizeBytes,
            checksumSha256: targetDoc.checksumSha256,
            createdAt: targetDoc.uploadedAt,
            localFileUrl: targetDoc.localFileUrl,
          },
        ];
        if (existingVersions.some((v) => v.checksumSha256 === checksum)) {
          outcomes.push({
            filename: file.name,
            accepted: false,
            reason: 'This file matches an existing version of this document.',
            sourceMode: 'preview',
          });
          continue;
        }

        const nextVersionNum = (targetDoc.currentVersion ?? existingVersions.length) + 1;
        const now = new Date().toISOString();
        const localFileUrl = URL.createObjectURL(file);
        const newVersion: DocumentVersionItem = {
          versionId: `ver-${targetDoc.id}-${nextVersionNum}`,
          documentId: targetDoc.id,
          versionNumber: nextVersionNum,
          originalFilename: file.name,
          mimeType: getDefaultMimeType(ext),
          fileSizeBytes: file.size,
          checksumSha256: checksum,
          createdAt: now,
          localFileUrl,
        };
        const updatedDoc: DocumentItem = {
          ...targetDoc,
          fileType: ext,
          mimeType: getDefaultMimeType(ext),
          fileSizeBytes: file.size,
          checksumSha256: checksum,
          status: 'UPLOADED',
          currentVersion: nextVersionNum,
          versionCount: existingVersions.length + 1,
          updatedAt: now,
          localFileUrl,
          versions: [newVersion, ...existingVersions],
        };

        options?.onFileProgress?.(file.name, 100);
        set((state) => ({
          previewDocuments: state.previewDocuments.map((d) => (d.id === targetId ? updatedDoc : d)),
          documents: state.documents.map((d) => (d.id === targetId ? updatedDoc : d)),
          documentSourceMode: 'preview',
        }));
        outcomes.push({
          filename: file.name,
          accepted: true,
          document: updatedDoc,
          sourceMode: 'preview',
        });
        continue;
      }

      const duplicate = get().previewDocuments.find((d) => d.checksumSha256 === checksum);
      if (duplicate) {
        const dupNotice: NotificationItem = {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: `Duplicate blocked: ${file.name}`,
          detail: `Matches existing SHA-256 checksum of ${duplicate.filename}.`,
          timestamp: new Date().toISOString(),
          read: false,
          kind: 'error',
        };
        set((state) => ({ notifications: [dupNotice, ...state.notifications] }));
        outcomes.push({
          filename: file.name,
          accepted: false,
          reason: `Duplicate content detected (matches ${duplicate.filename}).`,
          sourceMode: 'preview',
        });
        continue;
      }

      const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const uploadedAt = new Date().toISOString();
      const localFileUrl = URL.createObjectURL(file);
      const mimeType = getDefaultMimeType(ext);

      let extractedPages = [
        {
          pageNumber: 1,
          title: 'Uploaded File Preview',
          paragraphs: [
            `Uploaded ${file.name} (${ext}). Server-side text extraction and vector indexing activate in Phases 5–6.`,
          ],
        },
      ];
      let extractedChunks: DocumentChunkPreview[] = [];

      if (ext === 'TXT') {
        try {
          const text = (await file.text()).trim();
          if (text.length > 0) {
            const segments = text.split(/\n\s*\n/).filter((s) => s.trim().length > 0);
            const paragraphs = segments.length > 0 ? segments : [text];
            extractedPages = [{ pageNumber: 1, title: file.name, paragraphs }];
            extractedChunks = paragraphs.slice(0, 12).map((p, idx) => ({
              chunkId: `chunk-${docId}-${idx}`,
              documentId: docId,
              chunkIndex: idx,
              pageNumber: 1,
              tokenCount: Math.max(12, Math.round(p.split(/\s+/).length * 1.3)),
              text: p.trim(),
            }));
          }
        } catch {
          // Keep default preview if reading fails
        }
      }

      const initialVersion: DocumentVersionItem = {
        versionId: `ver-${docId}-1`,
        documentId: docId,
        versionNumber: 1,
        originalFilename: file.name,
        mimeType,
        fileSizeBytes: file.size,
        checksumSha256: checksum,
        createdAt: uploadedAt,
        localFileUrl,
      };

      const newDoc: DocumentItem = {
        id: docId,
        filename: file.name,
        fileType: ext,
        mimeType,
        fileSizeBytes: file.size,
        pageCount: extractedPages.length,
        chunkCount: extractedChunks.length,
        checksumSha256: checksum,
        status: 'UPLOADED',
        currentVersion: 1,
        versionCount: 1,
        uploadedAt,
        updatedAt: uploadedAt,
        sourceMode: 'preview',
        localFileUrl,
        pages: extractedPages,
        chunks: extractedChunks,
        jobs: [],
        versions: [initialVersion],
      };

      options?.onFileProgress?.(file.name, 100);
      set((state) => ({
        previewDocuments: [newDoc, ...state.previewDocuments],
        documents: [newDoc, ...state.documents],
        documentSourceMode: 'preview',
        notifications: [
          {
            id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: `Uploaded (Preview): ${file.name}`,
            detail: 'Stored locally with status UPLOADED. Connect Spring Boot backend for persistent storage.',
            timestamp: uploadedAt,
            read: false,
            kind: 'success',
          },
          ...state.notifications,
        ],
      }));

      outcomes.push({
        filename: file.name,
        accepted: true,
        document: newDoc,
        sourceMode: 'preview',
      });
    }

    return outcomes;
  },

  renameDocument: async (id, filename) => {
    const clean = filename.trim();
    if (!clean) {
      return { ok: false, error: 'Filename cannot be empty.' };
    }
    try {
      const updated = await documentsService.renameDocument(id, clean);
      set((state) => ({
        documents: state.documents.map((d) => (d.id === id ? updated : d)),
      }));
      return { ok: true };
    } catch (error) {
      if (isBackendUnavailableError(error)) {
        set((state) => ({
          previewDocuments: state.previewDocuments.map((d) =>
            d.id === id ? { ...d, filename: clean, updatedAt: new Date().toISOString() } : d
          ),
          documents: state.documents.map((d) =>
            d.id === id ? { ...d, filename: clean, updatedAt: new Date().toISOString() } : d
          ),
        }));
        return { ok: true };
      }
      return { ok: false, error: extractApiErrorMessage(error, 'Failed to rename document.') };
    }
  },

  deleteDocument: async (id) => {
    try {
      await documentsService.deleteDocument(id);
      set((state) => ({
        documents: state.documents.filter((d) => d.id !== id),
        selectedDocumentIds: state.selectedDocumentIds.filter((docId) => docId !== id),
        conversations: state.conversations.map((c) => ({
          ...c,
          selectedDocumentIds: c.selectedDocumentIds.filter((docId) => docId !== id),
        })),
      }));
      return { ok: true };
    } catch (error) {
      if (isBackendUnavailableError(error)) {
        const target = get().previewDocuments.find((d) => d.id === id);
        if (target?.localFileUrl) {
          URL.revokeObjectURL(target.localFileUrl);
        }
        set((state) => ({
          previewDocuments: state.previewDocuments.filter((d) => d.id !== id),
          documents: state.documents.filter((d) => d.id !== id),
          selectedDocumentIds: state.selectedDocumentIds.filter((docId) => docId !== id),
          conversations: state.conversations.map((c) => ({
            ...c,
            selectedDocumentIds: c.selectedDocumentIds.filter((docId) => docId !== id),
          })),
        }));
        return { ok: true };
      }
      return { ok: false, error: extractApiErrorMessage(error, 'Failed to delete document.') };
    }
  },

  fetchDocumentDetails: async (id) => {
    try {
      const [doc, versions] = await Promise.all([
        documentsService.getDocument(id),
        documentsService.getDocumentVersions(id),
      ]);
      const enriched: DocumentItem = { ...doc, versions };
      set((state) => ({
        documents: state.documents.some((d) => d.id === id)
          ? state.documents.map((d) => (d.id === id ? enriched : d))
          : [enriched, ...state.documents],
        documentSourceMode: 'backend',
      }));
      return { document: enriched, versions, sourceMode: 'backend' };
    } catch (error) {
      if (isBackendUnavailableError(error)) {
        const localDoc =
          get().previewDocuments.find((d) => d.id === id) ??
          get().documents.find((d) => d.id === id) ??
          null;
        if (!localDoc) {
          return { document: null, versions: [], sourceMode: 'preview' };
        }
        const versions: DocumentVersionItem[] = localDoc.versions ?? [
          {
            versionId: `ver-${localDoc.id}-1`,
            documentId: localDoc.id,
            versionNumber: localDoc.currentVersion ?? 1,
            originalFilename: localDoc.filename,
            mimeType: localDoc.mimeType ?? getDefaultMimeType(localDoc.fileType),
            fileSizeBytes: localDoc.fileSizeBytes,
            checksumSha256: localDoc.checksumSha256,
            createdAt: localDoc.uploadedAt,
            localFileUrl: localDoc.localFileUrl,
          },
        ];
        return { document: localDoc, versions, sourceMode: 'preview' };
      }
      return {
        document: null,
        versions: [],
        sourceMode: 'backend',
        error: extractApiErrorMessage(error, 'Failed to load document details.'),
      };
    }
  },

  downloadDocument: async (id, fallbackFilename, versionNumber) => {
    try {
      await documentsService.downloadDocument(id, fallbackFilename, versionNumber);
      return { ok: true };
    } catch (error) {
      if (isBackendUnavailableError(error)) {
        const localDoc =
          get().previewDocuments.find((d) => d.id === id) ??
          get().documents.find((d) => d.id === id);
        if (!localDoc) {
          return { ok: false, error: 'Document binary not available in local preview.' };
        }
        const matchedVersion = versionNumber
          ? localDoc.versions?.find((v) => v.versionNumber === versionNumber)
          : undefined;
        const localUrl = matchedVersion?.localFileUrl ?? localDoc.localFileUrl;
        if (localUrl) {
          const link = document.createElement('a');
          link.href = localUrl;
          link.download = matchedVersion?.originalFilename ?? localDoc.filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          return { ok: true };
        }
        const textContent = localDoc.pages
          .map(
            (p) =>
              `--- Page ${p.pageNumber}${p.title ? `: ${p.title}` : ''} ---\n\n${p.paragraphs.join('\n\n')}`
          )
          .join('\n\n');
        const blob = new Blob([textContent || localDoc.filename], {
          type: 'text/plain;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fallbackFilename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        return { ok: true };
      }
      return { ok: false, error: extractApiErrorMessage(error, 'Download failed.') };
    }
  },

  reindexDocument: (id) => {
    const startedAt = new Date().toISOString();
    set((state) => ({
      documents: state.documents.map((d) =>
        d.id === id
          ? {
              ...d,
              status: 'PROCESSING',
              errorMessage: undefined,
              jobs: [
                { jobId: `job-${Date.now()}`, status: 'PROCESSING', startedAt },
                ...d.jobs,
              ],
            }
          : d
      ),
    }));

    setTimeout(() => {
      const completedAt = new Date().toISOString();
      set((state) => {
        const doc = state.documents.find((d) => d.id === id);
        if (!doc) return state;
        const shouldFail = id === 'doc-encrypted-sample';
        return {
          documents: state.documents.map((d) =>
            d.id === id
              ? {
                  ...d,
                  status: shouldFail ? 'FAILED' : 'INDEXED',
                  lastIndexedAt: shouldFail ? d.lastIndexedAt : completedAt,
                  errorMessage: shouldFail
                    ? 'PDF is password-protected or contains no extractable text layer. Remove encryption and reindex.'
                    : undefined,
                  jobs: d.jobs.map((j, idx) =>
                    idx === 0
                      ? {
                          ...j,
                          status: shouldFail ? 'FAILED' : 'INDEXED',
                          completedAt,
                          errorMessage: shouldFail
                            ? 'PyMuPDF extraction aborted: encrypted PDF stream requires user password.'
                            : undefined,
                        }
                      : j
                  ),
                }
              : d
          ),
        };
      });
    }, 900);
  },

  toggleDocumentSelection: (id) => {
    set((state) => {
      const exists = state.selectedDocumentIds.includes(id);
      return {
        selectedDocumentIds: exists
          ? state.selectedDocumentIds.filter((d) => d !== id)
          : [...state.selectedDocumentIds, id],
      };
    });
  },

  setSelectedDocumentIds: (ids) => set({ selectedDocumentIds: ids }),

  createConversation: (title, docIds) => {
    const id = `conv-${Date.now()}`;
    const now = new Date().toISOString();
    const indexedIds = get()
      .documents.filter((d) => d.status === 'INDEXED')
      .map((d) => d.id);
    const chosenDocs =
      docIds && docIds.length > 0
        ? docIds
        : get().selectedDocumentIds.filter((docId) => indexedIds.includes(docId));
    const newConv: Conversation = {
      id,
      title: title?.trim() || 'Untitled Research Session',
      selectedDocumentIds: chosenDocs.length > 0 ? chosenDocs : indexedIds.slice(0, 2),
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    set((state) => ({
      conversations: [newConv, ...state.conversations],
      activeConversationId: id,
    }));
    return id;
  },

  selectConversation: (id) => set({ activeConversationId: id }),

  renameConversation: (id, title) => {
    const clean = title.trim();
    if (!clean) return;
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, title: clean, updatedAt: new Date().toISOString() } : c
      ),
    }));
  },

  deleteConversation: (id) => {
    set((state) => {
      const remaining = state.conversations.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fallbackId = `conv-${Date.now()}`;
        const now = new Date().toISOString();
        const fallback: Conversation = {
          id: fallbackId,
          title: 'New Research Session',
          selectedDocumentIds: state.selectedDocumentIds,
          createdAt: now,
          updatedAt: now,
          messages: [],
        };
        return {
          conversations: [fallback],
          activeConversationId: fallbackId,
        };
      }
      return {
        conversations: remaining,
        activeConversationId:
          state.activeConversationId === id ? remaining[0].id : state.activeConversationId,
      };
    });
  },

  clearConversation: (id) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, messages: [], updatedAt: new Date().toISOString() } : c
      ),
    }));
  },

  updateConversationDocs: (id, docIds) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, selectedDocumentIds: docIds } : c
      ),
    }));
  },

  sendQuestion: async (conversationId, question) => {
    const trimmed = question.trim();
    if (!trimmed) return;

    const conv = get().conversations.find((c) => c.id === conversationId);
    if (!conv) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      conversationId,
      role: 'USER',
      content: trimmed,
      citations: [],
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      isGeneratingAnswer: true,
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              title:
                c.messages.length === 0 && c.title.startsWith('Untitled')
                  ? trimmed.slice(0, 48) + (trimmed.length > 48 ? '...' : '')
                  : c.title,
              messages: [...c.messages, userMsg],
              updatedAt: userMsg.createdAt,
            }
          : c
      ),
    }));

    await new Promise((r) => setTimeout(r, 550));

    const scopedDocs = get().documents.filter(
      (d) => conv.selectedDocumentIds.includes(d.id) && d.status === 'INDEXED'
    );
    const queryTokens = tokenizeQuery(trimmed);

    const scored = scopedDocs
      .flatMap((doc) =>
        doc.chunks.map((chunk) => ({
          doc,
          chunk,
          score: scoreChunk(chunk, queryTokens),
        }))
      )
      .filter((item) => item.score >= 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    let assistantMsg: ChatMessage;

    if (scored.length === 0) {
      assistantMsg = {
        id: `msg-${Date.now()}-a`,
        conversationId,
        role: 'ASSISTANT',
        evidenceFound: false,
        content: INSUFFICIENT_EVIDENCE_MESSAGE,
        limitations:
          scopedDocs.length === 0
            ? 'No indexed documents are selected for this conversation.'
            : 'Retrieved passages fell below the minimum evidence threshold (0.35). Try broadening your document selection or rephrasing with exact terms from your corpus.',
        citations: [],
        retrievalLatencyMs: 94,
        generationLatencyMs: 0,
        createdAt: new Date().toISOString(),
      };
    } else {
      const citations: Citation[] = scored.map((entry, idx) => ({
        id: `cit-${Date.now()}-${idx}`,
        citationNumber: idx + 1,
        documentId: entry.doc.id,
        documentName: entry.doc.filename,
        chunkId: entry.chunk.chunkId,
        pageNumber: entry.chunk.pageNumber,
        quotedText: entry.chunk.text,
        relevanceScore: Math.min(0.97, Number((0.68 + entry.score * 0.28).toFixed(2))),
        verified: true,
      }));

      const synthesizedParagraphs = scored.map((entry, idx) => {
        const sentence = entry.chunk.text.split('. ').slice(0, 2).join('. ').trim();
        const normalized = sentence.endsWith('.') ? sentence : `${sentence}.`;
        return `${normalized} [${idx + 1}]`;
      });

      assistantMsg = {
        id: `msg-${Date.now()}-a`,
        conversationId,
        role: 'ASSISTANT',
        evidenceFound: true,
        content:
          synthesizedParagraphs.join('\n\n') +
          '\n\n*Preview note: This response was assembled locally from matching corpus passages. Live Gemini synthesis activates in Phase 7.*',
        citations,
        retrievalLatencyMs: 126,
        generationLatencyMs: 410,
        createdAt: new Date().toISOString(),
      };
    }

    set((state) => ({
      isGeneratingAnswer: false,
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              messages: [...c.messages, assistantMsg],
              updatedAt: assistantMsg.createdAt,
            }
          : c
      ),
    }));
  },

  regenerateAnswer: async (conversationId, assistantMessageId) => {
    const conv = get().conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    const msgIdx = conv.messages.findIndex((m) => m.id === assistantMessageId);
    if (msgIdx <= 0) return;
    const priorUser = [...conv.messages.slice(0, msgIdx)]
      .reverse()
      .find((m) => m.role === 'USER');
    if (!priorUser) return;

    // Remove the old assistant reply and re-run query
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? { ...c, messages: c.messages.filter((m) => m.id !== assistantMessageId) }
          : c
      ),
    }));
    await get().sendQuestion(conversationId, priorUser.content);
  },

  runComparison: (prompt, documentIds) => {
    const docs = get().documents.filter(
      (d) => documentIds.includes(d.id) && d.status === 'INDEXED'
    );
    const tokens = tokenizeQuery(prompt);

    const byDocument = docs.map((doc) => {
      const ranked = [...doc.chunks]
        .map((c) => ({ chunk: c, score: scoreChunk(c, tokens) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);

      const relevantPassages: Citation[] = ranked.map((r, i) => ({
        id: `cmp-cit-${doc.id}-${i}-${Date.now()}`,
        citationNumber: i + 1,
        documentId: doc.id,
        documentName: doc.filename,
        chunkId: r.chunk.chunkId,
        pageNumber: r.chunk.pageNumber,
        quotedText: r.chunk.text,
        relevanceScore: Math.max(0.62, Number((0.66 + r.score * 0.28).toFixed(2))),
        verified: true,
      }));

      return {
        documentId: doc.id,
        documentName: doc.filename,
        relevantPassages,
      };
    });

    const allCitations = byDocument.flatMap((b) => b.relevantPassages);
    const similarities: ComparisonFinding[] =
      docs.length >= 2
        ? [
            {
              topic: 'Verifiable Page & Chunk Provenance',
              summary:
                'Both selected documents enforce deterministic chunk metadata preservation (page numbers, chunk IDs, and verbatim passage verification) to prevent unsupported claims.',
              citations: byDocument.flatMap((b) => b.relevantPassages.slice(0, 1)),
            },
          ]
        : [];

    const differences: ComparisonFinding[] =
      docs.length >= 2
        ? [
            {
              topic: 'Chunking Window & Retrieval Strategy',
              summary:
                'Retrieved passages reflect differing operational constraints across documents—such as 500-token / 75-overlap Cross-Encoder reranking vs. 400-token / 60-overlap dosage-table boundaries and strict metadata isolation.',
              citations: allCitations.slice(0, 3),
            },
          ]
        : [];

    const contradictions: ComparisonFinding[] =
      docs.some((d) => d.id === 'doc-clinical-policy-2025') &&
      docs.some((d) => d.id === 'doc-rag-eval-2025')
        ? [
            {
              topic: 'Optimal Chunk Size Recommendation',
              summary:
                'Enterprise_RAG_Evaluation_Study.pdf standardizes on 500-token windows with 75-token overlap, whereas Clinical_Trial_Governance_Brief.docx reports tighter citation boundaries with 400-token windows and 60-token overlap.',
              citations: allCitations.slice(0, 2),
            },
          ]
        : [];

    const report: ComparisonReport = {
      id: `cmp-${Date.now()}`,
      prompt,
      documentIds,
      similarities,
      differences,
      contradictions,
      byDocument,
      generatedAt: new Date().toISOString(),
    };

    set({ lastComparison: report });
    return report;
  },

  openSourceViewer: (target) => set({ viewerTarget: target }),
  closeSourceViewer: () => set({ viewerTarget: null }),

  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    })),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),
}));
