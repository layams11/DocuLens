import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { UploadDropzone } from '../components/documents/UploadDropzone';
import { useAppStore } from '../store/useAppStore';
import { DocumentFileType, DocumentItem, DocumentStatus } from '../types/domain';
import { formatBytes, formatShortDate } from '../utils/formatters';

const STATUS_FILTERS: ReadonlyArray<'ALL' | DocumentStatus> = [
  'ALL',
  'UPLOADED',
  'PROCESSING',
  'READY',
  'INDEXED',
  'FAILED',
];

const FILE_TYPE_FILTERS: ReadonlyArray<'ALL' | DocumentFileType> = ['ALL', 'PDF', 'DOCX', 'TXT'];

export const DocumentsPage: React.FC = () => {
  const documents = useAppStore((s) => s.documents);
  const documentSourceMode = useAppStore((s) => s.documentSourceMode);
  const documentPagination = useAppStore((s) => s.documentPagination);
  const isLoadingDocuments = useAppStore((s) => s.isLoadingDocuments);
  const documentsError = useAppStore((s) => s.documentsError);
  const selectedDocumentIds = useAppStore((s) => s.selectedDocumentIds);

  const fetchDocuments = useAppStore((s) => s.fetchDocuments);
  const toggleDocumentSelection = useAppStore((s) => s.toggleDocumentSelection);
  const renameDocument = useAppStore((s) => s.renameDocument);
  const deleteDocument = useAppStore((s) => s.deleteDocument);
  const downloadDocument = useAppStore((s) => s.downloadDocument);
  const openSourceViewer = useAppStore((s) => s.openSourceViewer);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DocumentStatus>('ALL');
  const [fileTypeFilter, setFileTypeFilter] = useState<'ALL' | DocumentFileType>('ALL');
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadDocuments = useCallback(() => {
    void fetchDocuments({
      search: query,
      status: statusFilter,
      fileType: fileTypeFilter,
      page,
      size: pageSize,
      sortBy: 'createdAt',
      sortDir: 'desc',
    });
  }, [fetchDocuments, query, statusFilter, fileTypeFilter, page]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const startRename = (id: string, currentName: string) => {
    setActionError(null);
    setEditingId(id);
    setEditingName(currentName);
  };

  const commitRename = async (id: string) => {
    if (!editingName.trim()) {
      setActionError('Document filename cannot be empty.');
      return;
    }
    const res = await renameDocument(id, editingName);
    if (!res.ok) {
      setActionError(res.error ?? 'Unable to rename document.');
      return;
    }
    setActionError(null);
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setActionError(null);
    const res = await deleteDocument(deleteTarget.id);
    setIsDeleting(false);
    if (!res.ok) {
      setActionError(res.error ?? 'Failed to delete document.');
      return;
    }
    setDeleteTarget(null);
    loadDocuments();
  };

  const handleDownload = async (doc: DocumentItem) => {
    setActionError(null);
    const res = await downloadDocument(doc.id, doc.filename);
    if (!res.ok) {
      setActionError(res.error ?? 'Failed to download document.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            My Documents
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload PDF, DOCX, and TXT files, manage document versions, and download original
            files.
          </p>
        </div>
        <div className="text-right text-xs text-slate-500 tabular-nums space-y-0.5">
          <div>
            {documentSourceMode === 'backend'
              ? 'Connected to Spring Boot /api/documents'
              : 'Local Preview Fallback (backend API offline)'}
          </div>
          <div>{selectedDocumentIds.length} document(s) selected for retrieval</div>
        </div>
      </div>

      {/* Upload Section */}
      <UploadDropzone
        onUploadComplete={(outcomes) => {
          if (outcomes.some((o) => o.accepted)) {
            loadDocuments();
          }
        }}
      />

      {(documentsError || actionError) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionError ?? documentsError}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Filter documents by filename..."
            aria-label="Filter documents by filename"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {FILE_TYPE_FILTERS.map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() => {
                  setFileTypeFilter(ft);
                  setPage(0);
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  fileTypeFilter === ft
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ft === 'ALL' ? 'All Types' : ft}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(0);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'ALL' ? 'All Files' : status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Document Library Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoadingDocuments ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading documents...</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">No documents match your filter</p>
            <p className="mt-1 text-xs text-slate-500">
              Upload a PDF, DOCX, or TXT file above or clear the current filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-4 pr-2 w-10">Scope</th>
                  <th className="py-3 px-3">Document</th>
                  <th className="py-3 px-3">Type / Size</th>
                  <th className="py-3 px-3 text-right">Version</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Updated</th>
                  <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((doc) => {
                  const isSelected = selectedDocumentIds.includes(doc.id);
                  const isReady = doc.status === 'INDEXED' || doc.status === 'READY';
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={doc.status !== 'INDEXED'}
                          onChange={() => toggleDocumentSelection(doc.id)}
                          aria-label={`Select ${doc.filename} for search and chat`}
                          className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer disabled:opacity-40"
                        />
                      </td>

                      <td className="py-3.5 px-3 max-w-xs">
                        {editingId === doc.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void commitRename(doc.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                              aria-label="New document filename"
                              className="w-full rounded border border-blue-500 px-2 py-1 text-xs focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => void commitRename(doc.id)}
                              className="text-xs font-semibold text-blue-700 cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div>
                            <Link
                              to={`/app/documents/${doc.id}`}
                              className="font-semibold text-slate-900 hover:text-blue-700 truncate block"
                            >
                              {doc.filename}
                            </Link>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Uploaded {formatShortDate(doc.uploadedAt)}
                            </p>
                            {doc.errorMessage && (
                              <p className="mt-1 text-xs text-red-700">{doc.errorMessage}</p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {doc.fileType} · {formatBytes(doc.fileSizeBytes)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        v{doc.currentVersion ?? 1}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            isReady
                              ? 'text-emerald-700'
                              : doc.status === 'FAILED'
                                ? 'text-red-700'
                                : doc.status === 'UPLOADED'
                                  ? 'text-blue-700'
                                  : 'text-amber-700'
                          }`}
                        >
                          {isReady ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : doc.status === 'FAILED' ? (
                            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {doc.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortDate(doc.updatedAt ?? doc.lastIndexedAt ?? doc.uploadedAt)}
                      </td>

                      <td className="py-3.5 pl-3 pr-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openSourceViewer({ documentId: doc.id, pageNumber: 1 })}
                            title="Preview document"
                            aria-label={`Open ${doc.filename}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDownload(doc)}
                            title="Download original file"
                            aria-label={`Download ${doc.filename}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startRename(doc.id, doc.filename)}
                            title="Rename document"
                            aria-label={`Rename ${doc.filename}`}
                            className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(doc)}
                            title="Delete document"
                            aria-label={`Delete ${doc.filename}`}
                            className="rounded-md border border-slate-200 p-1.5 text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Showing page {documentPagination.page + 1} of{' '}
            {Math.max(1, documentPagination.totalPages)} · {documentPagination.totalElements}{' '}
            document(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!documentPagination.hasPrevious || isLoadingDocuments}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={!documentPagination.hasNext || isLoadingDocuments}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-doc-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="delete-doc-dialog-title" className="font-display text-base font-semibold text-slate-950">
              Delete document?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This will permanently remove{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.filename}</span> and all
              stored versions from document storage.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void confirmDelete()}
                className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
