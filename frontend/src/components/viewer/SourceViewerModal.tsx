import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const SourceViewerModal: React.FC = () => {
  const viewerTarget = useAppStore((s) => s.viewerTarget);
  const documents = useAppStore((s) => s.documents);
  const closeSourceViewer = useAppStore((s) => s.closeSourceViewer);
  const downloadDocument = useAppStore((s) => s.downloadDocument);

  const doc = useMemo(
    () => documents.find((d) => d.id === viewerTarget?.documentId) ?? null,
    [documents, viewerTarget]
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfNumPages, setPdfNumPages] = useState<number | null>(null);
  const [pdfRenderError, setPdfRenderError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (viewerTarget) {
      setCurrentPage(Math.max(1, viewerTarget.pageNumber));
      setSearchQuery('');
      setPdfNumPages(null);
      setPdfRenderError(null);
    }
  }, [viewerTarget]);

  // Render real PDF canvas via PDF.js if user uploaded a local PDF file
  useEffect(() => {
    if (!doc?.localFileUrl || doc.fileType !== 'PDF') return;
    let cancelled = false;

    const renderPdfPage = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({ url: doc.localFileUrl! });
        const pdf = await loadingTask.promise;
        if (cancelled) return;
        setPdfNumPages(pdf.numPages);
        const safePage = Math.min(Math.max(1, currentPage), pdf.numPages);
        const page = await pdf.getPage(safePage);
        if (cancelled) return;
        const viewport = page.getViewport({ scale: (zoom / 100) * 1.25 });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: ctx, canvas, viewport }).promise;
        setPdfRenderError(null);
      } catch {
        if (!cancelled) {
          setPdfRenderError('Unable to render PDF binary in browser preview.');
        }
      }
    };

    void renderPdfPage();
    return () => {
      cancelled = true;
    };
  }, [doc, currentPage, zoom]);

  if (!viewerTarget || !doc) return null;

  const totalPages = pdfNumPages ?? Math.max(doc.pageCount, doc.pages.length, 1);

  // Find structured page content closest to requested page number
  const activePageObj =
    doc.pages.find((p) => p.pageNumber === currentPage) ??
    doc.pages[Math.min(Math.max(0, currentPage - 1), Math.max(0, doc.pages.length - 1))] ??
    null;

  const handleDownload = async () => {
    if (doc.sourceMode === 'backend') {
      await downloadDocument(doc.id, doc.filename);
      return;
    }
    if (doc.localFileUrl) {
      const a = document.createElement('a');
      a.href = doc.localFileUrl;
      a.download = doc.filename;
      a.click();
      return;
    }
    const textContent = doc.pages
      .map((p) => `--- Page ${p.pageNumber}${p.title ? `: ${p.title}` : ''} ---\n\n${p.paragraphs.join('\n\n')}`)
      .join('\n\n');
    const blob = new Blob([textContent || doc.filename], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.filename}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderHighlightedParagraph = (paragraph: string) => {
    const highlight = viewerTarget.highlightText?.trim();
    const search = searchQuery.trim();
    const targetPhrase =
      search.length >= 2
        ? search
        : highlight && paragraph.toLowerCase().includes(highlight.slice(0, 32).toLowerCase())
          ? highlight
          : null;

    if (!targetPhrase) return paragraph;

    const lowerPara = paragraph.toLowerCase();
    const probe = targetPhrase.toLowerCase();
    const idx = lowerPara.indexOf(probe);
    if (idx === -1) {
      // Check sentence fragment match for cited passages
      const firstClause = targetPhrase.split('.')[0]?.trim();
      if (firstClause && firstClause.length > 12) {
        const subIdx = lowerPara.indexOf(firstClause.toLowerCase());
        if (subIdx !== -1) {
          return (
            <>
              {paragraph.slice(0, subIdx)}
              <mark className="rounded bg-blue-100 px-1 py-0.5 text-slate-950 font-medium">
                {paragraph.slice(subIdx, subIdx + firstClause.length)}
              </mark>
              {paragraph.slice(subIdx + firstClause.length)}
            </>
          );
        }
      }
      return paragraph;
    }

    return (
      <>
        {paragraph.slice(0, idx)}
        <mark className="rounded bg-blue-100 px-1 py-0.5 text-slate-950 font-medium">
          {paragraph.slice(idx, idx + targetPhrase.length)}
        </mark>
        {paragraph.slice(idx + targetPhrase.length)}
      </>
    );
  };

  const matchingPages = searchQuery.trim()
    ? doc.pages.filter((p) =>
        p.paragraphs.some((para) =>
          para.toLowerCase().includes(searchQuery.trim().toLowerCase())
        )
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-viewer-title"
    >
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-5 w-5 text-blue-300 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="source-viewer-title" className="truncate text-sm font-semibold">
                {doc.filename}
              </h2>
              <p className="text-xs text-slate-300 tabular-nums">
                {doc.fileType} · Viewing Page {currentPage} of {totalPages}
                {viewerTarget.citationNumber ? ` · Citation [${viewerTarget.citationNumber}]` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download
            </button>
            <button
              type="button"
              onClick={closeSourceViewer}
              aria-label="Close source viewer"
              className="inline-flex items-center justify-center rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation, Zoom & In-Document Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="font-mono text-xs text-slate-700 tabular-nums px-1">
              Page {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>

            <div className="ml-2 flex items-center gap-1 border-l border-slate-200 pl-3">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(75, z - 15))}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono text-xs text-slate-600 tabular-nums w-11 text-center">
                {zoom}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(160, z + 15))}
                className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search inside document..."
                className="w-56 rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
            {matchingPages.length > 0 && (
              <div className="flex items-center gap-1 text-xs text-slate-600">
                <span>Matches on p.</span>
                {matchingPages.map((mp) => (
                  <button
                    key={mp.pageNumber}
                    type="button"
                    onClick={() => setCurrentPage(mp.pageNumber)}
                    className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-medium text-blue-800 hover:bg-blue-100 cursor-pointer"
                  >
                    {mp.pageNumber}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Highlighted Citation Banner */}
        {viewerTarget.highlightText && (
          <div className="border-b border-blue-200 bg-blue-50/70 px-5 py-2.5 text-xs text-slate-800">
            <span className="font-semibold text-blue-900">Cited passage target: </span>
            <span className="italic">“{viewerTarget.highlightText}”</span>
          </div>
        )}

        {/* Document Viewport */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-6">
          {doc.localFileUrl && doc.fileType === 'PDF' && !pdfRenderError ? (
            <div className="flex flex-col items-center">
              <canvas
                ref={canvasRef}
                className="rounded border border-slate-300 bg-white shadow-sm"
              />
            </div>
          ) : activePageObj ? (
            <div
              className="mx-auto max-w-3xl rounded-lg border border-slate-200 bg-white p-8 shadow-sm transition-transform origin-top"
              style={{ fontSize: `${(zoom / 100) * 15}px` }}
            >
              <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{doc.filename}</span>
                <span className="font-mono tabular-nums">
                  Page {activePageObj.pageNumber} of {totalPages}
                </span>
              </div>

              {activePageObj.title && (
                <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
                  {activePageObj.title}
                </h3>
              )}

              <div className="space-y-4 leading-relaxed text-slate-800">
                {activePageObj.paragraphs.map((para, idx) => (
                  <p key={idx}>{renderHighlightedParagraph(para)}</p>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-xl rounded-lg border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-900">No readable page layer available</p>
              <p className="mt-1 text-xs text-slate-600">
                {doc.errorMessage ?? 'This document has not been extracted yet.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
