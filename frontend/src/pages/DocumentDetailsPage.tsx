import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Loader2,
  Trash2,
} from 'lucide-react';
import { UploadDropzone } from '../components/documents/UploadDropzone';
import { useAppStore } from '../store/useAppStore';
import { DocumentItem, DocumentVersionItem } from '../types/domain';
import { formatBytes, formatShortDate } from '../utils/formatters';

export const DocumentDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const documents = useAppStore((s) => s.documents);
  const fetchDocumentDetails = useAppStore((s) => s.fetchDocumentDetails);
  const downloadDocument = useAppStore((s) => s.downloadDocument);
  const deleteDocument = useAppStore((s) => s.deleteDocument);
  const openSourceViewer = useAppStore((s) => s.openSourceViewer);

  const cachedDoc = documents.find((d) => d.id === id) ?? null;
  const [doc, setDoc] = useState<DocumentItem | null>(cachedDoc);
  const [versions, setVersions] = useState<DocumentVersionItem[]>(cachedDoc?.versions ?? []);
  const [isLoading, setIsLoading] = useState(!cachedDoc);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    const result = await fetchDocumentDetails(id);
    if (result.error) {
      setError(result.error);
    }
    setDoc(result.document);
    setVersions(result.versions);
    setIsLoading(false);
  }, [id, fetchDocumentDetails]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const handleDownload = async (versionNumber?: number) => {
    if (!doc) return;
    setError(null);
    const res = await downloadDocument(doc.id, doc.filename, versionNumber);
    if (!res.ok) {
      setError(res.error ?? 'Unable to download document.');
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    setIsDeleting(true);
    const res = await deleteDocument(doc.id);
    setIsDeleting(false);
    if (!res.ok) {
      setError(res.error ?? 'Unable to delete document.');
      setConfirmDeleteOpen(false);
      return;
    }
    navigate('/app/documents');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Loading document details...</span>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="font-display text-lg font-semibold text-slate-950">Document not found</h1>
        <p className="mt-1 text-sm text-slate-600">
          {error ?? 'The requested document may have been deleted or belongs to another workspace.'}
        </p>
        <Link
          to="/app/documents"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to My Documents
        </Link>
      </div>
    );
  }

  const isReady = doc.status === 'INDEXED' || doc.status === 'READY';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/app/documents"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My Documents
          </Link>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-950">
            {doc.filename}
          </h1>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {doc.fileType} · {formatBytes(doc.fileSizeBytes)} · Version v{doc.currentVersion ?? 1}{' '}
            · Uploaded {formatShortDate(doc.uploadedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openSourceViewer({ documentId: doc.id, pageNumber: 1 })}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download Latest
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {(error || doc.errorMessage) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Document Notice</p>
            <p className="mt-0.5 text-xs">{error ?? doc.errorMessage}</p>
          </div>
        </div>
      )}

      {/* Metadata Summary */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Document Status</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-950">
            {isReady ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            ) : doc.status === 'FAILED' ? (
              <AlertCircle className="h-4 w-4 text-red-700" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
            )}
            {doc.status}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Active Version</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-slate-950 tabular-nums">
            v{doc.currentVersion ?? 1}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Stored Versions</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-slate-950 tabular-nums">
            {versions.length || doc.versionCount || 1}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Validated MIME Type</p>
          <p className="mt-1.5 font-mono text-xs font-medium text-slate-800 break-all">
            {doc.mimeType ?? doc.fileType}
          </p>
        </div>
      </div>

      {/* SHA-256 & Provenance */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-sm font-semibold text-slate-950">
          Integrity &amp; Storage Metadata
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">SHA-256 Checksum</dt>
            <dd className="mt-0.5 break-all font-mono text-slate-800">{doc.checksumSha256}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Last Updated</dt>
            <dd className="mt-0.5 text-slate-800 tabular-nums">
              {formatShortDate(doc.updatedAt ?? doc.lastIndexedAt ?? doc.uploadedAt)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Upload New Version */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-950">Upload New Version</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Uploading a new file increments the document version while preserving prior versions for
            audit and download.
          </p>
        </div>
        <UploadDropzone
          compact
          targetDocumentId={doc.id}
          onUploadComplete={(outcomes) => {
            if (outcomes.some((o) => o.accepted)) {
              void loadDetails();
            }
          }}
        />
      </div>

      {/* Version History Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-sm font-semibold text-slate-950">
            Version History ({versions.length})
          </h2>
        </div>

        {versions.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No version history available.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Version</th>
                  <th className="py-2.5 px-4">Original Filename</th>
                  <th className="py-2.5 px-4">Size</th>
                  <th className="py-2.5 px-4">SHA-256</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4 text-right">Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {versions.map((ver) => (
                  <tr key={ver.versionId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                      v{ver.versionNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {ver.originalFilename ?? doc.filename}
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                      {formatBytes(ver.fileSizeBytes)}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500">
                      {ver.checksumSha256.slice(0, 12)}...
                    </td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(ver.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDownload(ver.versionNumber)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Download className="h-3 w-3" aria-hidden="true" />
                        Download v{ver.versionNumber}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Indexed Chunks Preview (Phase 2 Sample / Phase 5+ Chunks) */}
      {doc.chunks.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-sm font-semibold text-slate-950">
              Extracted Chunks Preview ({doc.chunks.length})
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {doc.chunks.map((chunk) => (
              <div key={chunk.chunkId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                  <span className="font-mono font-medium text-slate-700">
                    Chunk #{chunk.chunkIndex} · Page {chunk.pageNumber} · {chunk.tokenCount} tokens
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      openSourceViewer({
                        documentId: doc.id,
                        pageNumber: chunk.pageNumber,
                        highlightText: chunk.text,
                      })
                    }
                    className="font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Inspect page {chunk.pageNumber} →
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">{chunk.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-delete-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 id="details-delete-dialog-title" className="font-display text-base font-semibold text-slate-950">
              Delete document?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              This will permanently remove{' '}
              <span className="font-semibold text-slate-900">{doc.filename}</span> and all stored
              versions.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleDelete()}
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
