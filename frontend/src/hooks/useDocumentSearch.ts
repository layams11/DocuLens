import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { DocumentFileType, SearchMode, SearchResultItem } from '../types/domain';

export interface SearchFilters {
  query: string;
  mode: SearchMode;
  documentId: string;
  fileType: 'ALL' | DocumentFileType;
  minPage: string;
  maxPage: string;
  minScore: number;
}

export function useDocumentSearch(filters: SearchFilters): SearchResultItem[] {
  const documents = useAppStore((s) => s.documents);

  return useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const terms = q.split(/\s+/).filter((t) => t.length > 1);
    const minP = filters.minPage ? Number(filters.minPage) : null;
    const maxP = filters.maxPage ? Number(filters.maxPage) : null;

    const results: SearchResultItem[] = [];

    for (const doc of documents) {
      if (doc.status !== 'INDEXED') continue;
      if (filters.documentId !== 'ALL' && doc.id !== filters.documentId) continue;
      if (filters.fileType !== 'ALL' && doc.fileType !== filters.fileType) continue;

      for (const chunk of doc.chunks) {
        if (minP !== null && chunk.pageNumber < minP) continue;
        if (maxP !== null && chunk.pageNumber > maxP) continue;

        const lowerText = chunk.text.toLowerCase();
        const matchedTerms = terms.filter((t) => lowerText.includes(t));

        let score = 0;
        if (!q) {
          score = 0.75;
        } else if (filters.mode === 'KEYWORD') {
          if (lowerText.includes(q)) {
            score = 0.96;
          } else if (matchedTerms.length > 0) {
            score = 0.45 + (matchedTerms.length / terms.length) * 0.45;
          }
        } else if (filters.mode === 'SEMANTIC') {
          // Preview semantic affinity based on token overlap + domain keyword expansion
          const semanticBoost =
            (q.includes('hallucination') || q.includes('abstention')) &&
            lowerText.includes('unsupported')
              ? 0.35
              : (q.includes('security') || q.includes('tenant')) &&
                  lowerText.includes('user_id')
                ? 0.35
                : 0;
          const overlap = terms.length > 0 ? matchedTerms.length / terms.length : 0;
          if (overlap > 0 || semanticBoost > 0) {
            score = Math.min(0.95, 0.42 + overlap * 0.46 + semanticBoost);
          }
        } else {
          // HYBRID
          const exactBonus = lowerText.includes(q) ? 0.22 : 0;
          const overlap = terms.length > 0 ? matchedTerms.length / terms.length : 0;
          if (overlap > 0 || exactBonus > 0) {
            score = Math.min(0.98, 0.48 + overlap * 0.36 + exactBonus);
          }
        }

        if (score >= filters.minScore) {
          results.push({
            id: `${doc.id}-${chunk.chunkId}`,
            documentId: doc.id,
            documentName: doc.filename,
            fileType: doc.fileType,
            pageNumber: chunk.pageNumber,
            chunkId: chunk.chunkId,
            passage: chunk.text,
            score: Number(score.toFixed(2)),
            matchedTerms,
          });
        }
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }, [documents, filters]);
}
