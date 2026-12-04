import React from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { Citation } from '../../types/domain';
import { useAppStore } from '../../store/useAppStore';

interface CitationCardProps {
  citation: Citation;
  onViewSource?: (citation: Citation) => void;
}

export const CitationCard: React.FC<CitationCardProps> = ({ citation, onViewSource }) => {
  const openSourceViewer = useAppStore((s) => s.openSourceViewer);

  const handleOpen = () => {
    if (onViewSource) {
      onViewSource(citation);
      return;
    }
    openSourceViewer({
      documentId: citation.documentId,
      pageNumber: citation.pageNumber,
      highlightText: citation.quotedText,
      citationNumber: citation.citationNumber,
    });
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3.5 transition-colors hover:border-blue-300">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
            [{citation.citationNumber}]
          </span>
          <span className="truncate text-sm font-semibold text-slate-900">
            {citation.documentName}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
          <span>Page {citation.pageNumber}</span>
          <span aria-hidden="true">·</span>
          <span>Relevance {(citation.relevanceScore * 100).toFixed(0)}%</span>
          {citation.verified && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            </>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-slate-600 line-clamp-3">
        “{citation.quotedText}”
      </p>

      <div className="mt-2.5 flex items-center justify-end">
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
        >
          View source
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
