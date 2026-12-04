import React from 'react';
import { useAppStore } from '../store/useAppStore';

export const AnalyticsPage: React.FC = () => {
  const documents = useAppStore((s) => s.documents);
  const conversations = useAppStore((s) => s.conversations);

  const totalUploaded = documents.length;
  const indexedDocs = documents.filter((d) => d.status === 'INDEXED').length;
  const failedDocs = documents.filter((d) => d.status === 'FAILED').length;
  const totalPages = documents.reduce((sum, d) => sum + d.pageCount, 0);
  const totalChunks = documents.reduce((sum, d) => sum + d.chunkCount, 0);

  const assistantMessages = conversations.flatMap((c) =>
    c.messages.filter((m) => m.role === 'ASSISTANT')
  );
  const userQuestions = conversations.flatMap((c) =>
    c.messages.filter((m) => m.role === 'USER')
  );

  const withRetrievalLatency = assistantMessages.filter((m) => typeof m.retrievalLatencyMs === 'number');
  const avgRetrievalMs =
    withRetrievalLatency.length > 0
      ? Math.round(
          withRetrievalLatency.reduce((s, m) => s + (m.retrievalLatencyMs ?? 0), 0) /
            withRetrievalLatency.length
        )
      : 0;

  const withGenLatency = assistantMessages.filter(
    (m) => typeof m.generationLatencyMs === 'number' && (m.generationLatencyMs ?? 0) > 0
  );
  const avgGenerationMs =
    withGenLatency.length > 0
      ? Math.round(
          withGenLatency.reduce((s, m) => s + (m.generationLatencyMs ?? 0), 0) /
            withGenLatency.length
        )
      : 0;

  const allCitations = assistantMessages.flatMap((m) => m.citations);
  const verifiedCitations = allCitations.filter((c) => c.verified).length;
  const citationValidationRate =
    allCitations.length > 0 ? Math.round((verifiedCitations / allCitations.length) * 100) : 100;

  const insufficientCount = assistantMessages.filter((m) => m.evidenceFound === false).length;
  const insufficientRate =
    assistantMessages.length > 0
      ? Math.round((insufficientCount / assistantMessages.length) * 100)
      : 0;

  // Compute citation frequency per document
  const docUsageCounts = documents
    .map((doc) => ({
      id: doc.id,
      filename: doc.filename,
      chunks: doc.chunkCount,
      citations: allCitations.filter((c) => c.documentId === doc.id).length,
    }))
    .sort((a, b) => b.citations - a.citations || b.chunks - a.chunks);

  const maxUsage = Math.max(1, ...docUsageCounts.map((d) => d.citations));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
          Analytics &amp; Retrieval Metrics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Document corpus health, usage activity, and citation validation telemetry computed from the
          current workspace state.
        </p>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
        <span className="font-semibold text-blue-900">Phase 2 Telemetry Scope:</span> Counts and
        citation validation rates below reflect your active browser session. Production backend
        telemetry (`/api/dashboard/ai-metrics`) and the Phase 12 evaluation benchmark connect once
        Spring Boot &amp; FastAPI are deployed.
      </div>

      {/* Document Analytics */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-950">Document Analytics</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: 'Uploaded Documents', value: totalUploaded },
            { label: 'Indexed Documents', value: indexedDocs },
            { label: 'Failed Documents', value: failedDocs },
            { label: 'Extracted Pages', value: totalPages },
            { label: 'Indexed Chunks', value: totalChunks },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* AI & Usage Performance */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-950">
          Usage &amp; AI Performance
        </h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: 'Questions Asked', value: userQuestions.length },
            { label: 'Conversations', value: conversations.length },
            { label: 'Avg Retrieval Latency', value: `${avgRetrievalMs} ms` },
            { label: 'Avg Generation Latency', value: `${avgGenerationMs} ms` },
            { label: 'Citation Validation Rate', value: `${citationValidationRate}%` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Breakdown Bars */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-950">
            Most Cited &amp; Searched Documents
          </h2>
          <div className="mt-4 space-y-4">
            {docUsageCounts.map((item) => {
              const widthPct = Math.round((item.citations / maxUsage) * 100);
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-slate-800">{item.filename}</span>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">
                      {item.citations} citation(s) · {item.chunks} chunks
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-700"
                      style={{ width: `${Math.max(item.citations > 0 ? widthPct : 4, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-950">
            Hallucination &amp; Abstention Guardrails
          </h2>
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-600">Insufficient-Evidence Frequency</span>
              <span className="font-mono font-semibold text-slate-950 tabular-nums">
                {insufficientRate}% ({insufficientCount}/{assistantMessages.length})
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-slate-600">Verified Citations Issued</span>
              <span className="font-mono font-semibold text-slate-950 tabular-nums">
                {verifiedCitations} / {allCitations.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Configured Vector Collection</span>
              <span className="font-mono text-slate-800">doculens_chunks (384d)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
