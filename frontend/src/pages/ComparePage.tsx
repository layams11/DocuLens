import React, { useState } from 'react';
import { GitCompare } from 'lucide-react';
import { CitationCard } from '../components/chat/CitationCard';
import { useAppStore } from '../store/useAppStore';

export const ComparePage: React.FC = () => {
  const documents = useAppStore((s) => s.documents);
  const runComparison = useAppStore((s) => s.runComparison);
  const lastComparison = useAppStore((s) => s.lastComparison);

  const indexedDocs = documents.filter((d) => d.status === 'INDEXED');

  const [selectedIds, setSelectedIds] = useState<string[]>(
    indexedDocs.slice(0, 2).map((d) => d.id)
  );
  const [prompt, setPrompt] = useState(
    'Compare chunking parameters, citation boundaries, and retrieval safeguards across these documents.'
  );

  const toggleDoc = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCompare = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length < 2 || !prompt.trim()) return;
    runComparison(prompt, selectedIds);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
          Multi-Document Comparison
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Select two or more indexed documents to extract similarities, differences, and
          contradictions with per-document source references.
        </p>
      </div>

      <form onSubmit={handleCompare} className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div>
          <h2 className="text-xs font-semibold text-slate-700">
            Select Documents to Compare ({selectedIds.length} selected · minimum 2)
          </h2>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {indexedDocs.map((doc) => {
              const checked = selectedIds.includes(doc.id);
              return (
                <label
                  key={doc.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/60'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDoc(doc.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{doc.filename}</p>
                    <p className="mt-0.5 text-slate-500 tabular-nums">
                      {doc.fileType} · {doc.pageCount} pages
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="compare-prompt" className="block text-xs font-semibold text-slate-700">
            Comparison Prompt
          </label>
          <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
            <input
              id="compare-prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Compare the methodologies and evaluation thresholds..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={selectedIds.length < 2 || !prompt.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare Documents
            </button>
          </div>
        </div>
      </form>

      {lastComparison ? (
        <div className="space-y-6">
          {/* Structured Comparison Sections */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {[
              { title: 'Similarities', items: lastComparison.similarities },
              { title: 'Differences', items: lastComparison.differences },
              { title: 'Contradictions & Conflicts', items: lastComparison.contradictions },
            ].map((section) => (
              <div key={section.title} className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  {section.title}
                </h2>
                {section.items.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No supported findings detected in this category for the selected prompt.
                  </p>
                ) : (
                  <div className="mt-3 space-y-4">
                    {section.items.map((item, idx) => (
                      <div key={idx} className="space-y-2">
                        <p className="text-xs font-semibold text-slate-900">{item.topic}</p>
                        <p className="text-xs leading-relaxed text-slate-600">{item.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Evidence Organized by Document */}
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Supporting Evidence by Document
            </h2>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {lastComparison.byDocument.map((group) => (
                <div
                  key={group.documentId}
                  className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
                >
                  <h3 className="truncate font-display text-sm font-semibold text-slate-950">
                    {group.documentName}
                  </h3>
                  <div className="space-y-2.5">
                    {group.relevantPassages.map((cit) => (
                      <CitationCard key={cit.id} citation={cit} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">Ready to compare documents</p>
          <p className="mt-1 text-xs text-slate-500">
            Select at least two indexed documents above and run a comparison prompt to inspect
            side-by-side citations.
          </p>
        </div>
      )}
    </div>
  );
};
