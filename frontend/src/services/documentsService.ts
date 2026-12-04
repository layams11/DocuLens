import axios from 'axios';
import { apiClient } from './apiClient';
import {
  DocumentFileType,
  DocumentItem,
  DocumentListQuery,
  DocumentPageResult,
  DocumentStatus,
  DocumentVersionItem,
} from '../types/domain';

interface BackendDocumentDto {
  id: string;
  filename: string;
  fileType: DocumentFileType;
  mimeType: string;
  fileSize: number;
  checksum: string;
  status: DocumentStatus;
  currentVersion: number;
  versionCount: number;
  createdAt: string;
  updatedAt: string;
}

interface BackendDocumentPageDto {
  items: BackendDocumentDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

interface BackendDocumentVersionDto {
  versionId: string;
  documentId: string;
  versionNumber: number;
  originalFilename: string | null;
  mimeType: string;
  fileSize: number;
  checksum: string;
  createdAt: string;
}

function mapBackendDocument(dto: BackendDocumentDto): DocumentItem {
  return {
    id: dto.id,
    filename: dto.filename,
    fileType: dto.fileType,
    mimeType: dto.mimeType,
    fileSizeBytes: dto.fileSize,
    pageCount: 0,
    chunkCount: 0,
    checksumSha256: dto.checksum,
    status: dto.status,
    currentVersion: dto.currentVersion,
    versionCount: dto.versionCount,
    uploadedAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    sourceMode: 'backend',
    pages: [],
    chunks: [],
    jobs: [],
  };
}

function mapBackendVersion(dto: BackendDocumentVersionDto): DocumentVersionItem {
  return {
    versionId: dto.versionId,
    documentId: dto.documentId,
    versionNumber: dto.versionNumber,
    originalFilename: dto.originalFilename,
    mimeType: dto.mimeType,
    fileSizeBytes: dto.fileSize,
    checksumSha256: dto.checksum,
    createdAt: dto.createdAt,
  };
}

export function isBackendUnavailableError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) {
    return false;
  }
  if (!error.response) {
    return true;
  }
  const status = error.response.status;
  // 502/503/504 indicate proxy/gateway cannot reach Spring Boot.
  // Also if a static dev server returns HTML 404 without JSON error payload, treat as offline fallback.
  if (status === 502 || status === 503 || status === 504) {
    return true;
  }
  if (status === 404) {
    const contentType = String(error.response.headers?.['content-type'] ?? '');
    return !contentType.includes('application/json');
  }
  return false;
}

export function extractApiErrorMessage(error: unknown, fallbackMessage: string): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    if (data?.message && typeof data.message === 'string') {
      return data.message;
    }
    if (error.response?.status === 401) {
      return 'Authentication is required to manage documents on the backend.';
    }
    if (error.response?.status === 413) {
      return 'Uploaded file exceeds the maximum allowed upload size.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallbackMessage;
}

export const documentsService = {
  async listDocuments(query: DocumentListQuery = {}): Promise<DocumentPageResult> {
    const params: Record<string, string | number> = {
      page: query.page ?? 0,
      size: query.size ?? 10,
      sortBy: query.sortBy ?? 'createdAt',
      sortDir: query.sortDir ?? 'desc',
    };
    if (query.search && query.search.trim().length > 0) {
      params.search = query.search.trim();
    }
    if (query.status && query.status !== 'ALL') {
      params.status = query.status;
    }
    if (query.fileType && query.fileType !== 'ALL') {
      params.fileType = query.fileType;
    }

    const response = await apiClient.get<BackendDocumentPageDto>('/documents', { params });
    const data = response.data;
    if (!data || !Array.isArray(data.items)) {
      throw new Error('Unexpected response format from /api/documents.');
    }

    return {
      items: data.items.map(mapBackendDocument),
      page: data.page,
      size: data.size,
      totalElements: data.totalElements,
      totalPages: data.totalPages,
      hasNext: data.hasNext,
      hasPrevious: data.hasPrevious,
      sourceMode: 'backend',
    };
  },

  async uploadDocument(
    file: File,
    options?: { documentId?: string; onProgress?: (percent: number) => void }
  ): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.documentId) {
      formData.append('documentId', options.documentId);
    }

    const endpoint = options?.documentId
      ? `/documents/${encodeURIComponent(options.documentId)}/versions`
      : '/documents';

    const response = await apiClient.post<BackendDocumentDto>(endpoint, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (!options?.onProgress) return;
        const total = progressEvent.total ?? file.size;
        if (total > 0) {
          const pct = Math.min(100, Math.round((progressEvent.loaded / total) * 100));
          options.onProgress(pct);
        }
      },
    });

    return mapBackendDocument(response.data);
  },

  async getDocument(id: string): Promise<DocumentItem> {
    const response = await apiClient.get<BackendDocumentDto>(
      `/documents/${encodeURIComponent(id)}`
    );
    return mapBackendDocument(response.data);
  },

  async renameDocument(id: string, filename: string): Promise<DocumentItem> {
    const response = await apiClient.patch<BackendDocumentDto>(
      `/documents/${encodeURIComponent(id)}`,
      { filename }
    );
    return mapBackendDocument(response.data);
  },

  async deleteDocument(id: string): Promise<void> {
    await apiClient.delete(`/documents/${encodeURIComponent(id)}`);
  },

  async getDocumentVersions(id: string): Promise<DocumentVersionItem[]> {
    const response = await apiClient.get<BackendDocumentVersionDto[]>(
      `/documents/${encodeURIComponent(id)}/versions`
    );
    return response.data.map(mapBackendVersion);
  },

  async downloadDocument(
    id: string,
    fallbackFilename: string,
    versionNumber?: number
  ): Promise<void> {
    const response = await apiClient.get<Blob>(
      `/documents/${encodeURIComponent(id)}/download`,
      {
        params: versionNumber ? { versionNumber } : undefined,
        responseType: 'blob',
      }
    );

    const disposition = String(response.headers?.['content-disposition'] ?? '');
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;\s]+)/i);
    const simpleMatch = disposition.match(/filename="?([^";]+)"?/i);
    const resolvedName = utf8Match?.[1]
      ? decodeURIComponent(utf8Match[1])
      : simpleMatch?.[1] ?? fallbackFilename;

    const blobUrl = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = resolvedName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(blobUrl);
  },
};
