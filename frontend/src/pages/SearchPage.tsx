import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, Search } from 'lucide-react';
import { useDocumentSearch } from '../hooks/useDocumentSearch';
import { useAppStore } from '../store/useAppStore';
import { DocumentFileType, SearchMode } from '../types/domain';

export const SearchPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const documents = useAppStore((s) => s.documents);
  const openSourceViewer = useAppStore((s) => s.openSourceViewer);

  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [mode, setMode] = useState<SearchMode>('HYBRID');
  const [documentId, setDocumentId] = useState('ALL');
  const [fileType, setFileType] = useState<'ALL' | DocumentFileType>('ALL');
  const [minPage, setMinPage] = useState('');
  const [maxPage, setMaxPage] = useState('');
  const [minScore, setMinScore] = useState(0.4);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setQuery(q);
  }, [searchParams]);

  const indexedDocs = documents.filter((d) => d.status === 'INDEXED');

  const results = useDocumentSearch({
    query,
    mode,
    documentId,
    fileType,
    minPage,
    maxPage,
    minScore,
  });

  const highlightPassage = (text: string, terms: string[]) => {
    if (!query.trim() || terms.length === 0) return text;
    const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, idx) =>
      terms.some((t) => part.toLowerCase() === t.toLowerCase()) ? (
        <mark key={idx} className="rounded bg-blue-100 px-0.5 font-medium text-slate-950">
          {part}
        </mark>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
          Document Search
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Run semantic, keyword, or hybrid searches across your authorized corpus with page and
          score filters.
        </p>
      </div>

      {/* Search Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search concepts, exact terms, or citations (e.g., Cross-Encoder reranking, 15 years)..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
            {(['SEMANTIC', 'KEYWORD', 'HYBRID'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'SEMANTIC' ? 'Semantic' : m === 'KEYWORD' ? 'Keyword' : 'Hybrid'}
              </button>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-doc" className="block text-xs font-medium text-slate-600">
              Document
            </label>
            <select
              id="filter-doc"
              value={documentId}
              onChange={(e) => setDocumentId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Indexed Documents</option>
              {indexedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs font-medium text-slate-600">
              File Type
            </label>
            <select
              id="filter-type"
              value={fileType}
              onChange={(e) => setFileType(e.target.value as 'ALL' | DocumentFileType)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Formats</option>
              <option value="PDF">PDF</option>
              <option value="DOCX">DOCX</option>
              <option value="TXT">TXT</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="min-page" className="block text-xs font-medium text-slate-600">
                Min Page
              </label>
              <input
                id="min-page"
                type="number"
                min={1}
                value={minPage}
                onChange={(e) => setMinPage(e.target.value)}
                placeholder="1"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="max-page" className="block text-xs font-medium text-slate-600">
                Max Page
              </label>
              <input
                id="max-page"
                type="number"
                min={1}
                value={maxPage}
                onChange={(e) => setMaxPage(e.target.value)}
                placeholder="50"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="min-score" className="block text-xs font-medium text-slate-600 tabular-nums">
              Min Relevance ({Math.round(minScore * 100)}%)
            </label>
            <input
              id="min-score"
              type="range"
              min={0.2}
              max={0.9}
              step={0.05}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="mt-3 w-full accent-blue-700"
            />
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
          <span>
            {results.length} matching passage(s) · Mode: {mode}
          </span>
          <span>Local preview search (Qdrant + BM25 connect in Phase 9–10)</span>
        </div>

        {results.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">No matching passages found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try lowering the minimum relevance threshold, switching to Hybrid mode, or clearing
              page filters.
            </p>
          </div>
        ) : (
          results.map((res) => (
            <div
              key={res.id}
              className="rounded-xl border border-slate-200 bg-white p-5 hover:border-blue-300 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                  <span>{res.documentName}</span>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
                  <span>{res.fileType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Page {res.pageNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-blue-700">
                    Score {(res.score * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                {highlightPassage(res.passage, res.matchedTerms)}
              </p>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    openSourceViewer({
                      documentId: res.documentId,
                      pageNumber: res.pageNumber,
                      highlightText: res.passage,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Open source
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
