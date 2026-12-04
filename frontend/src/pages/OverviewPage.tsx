import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSearch,
  MessageSquarePlus,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatShortDate } from '../utils/formatters';

export const OverviewPage: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const documents = useAppStore((s) => s.documents);
  const conversations = useAppStore((s) => s.conversations);
  const createConversation = useAppStore((s) => s.createConversation);
  const selectConversation = useAppStore((s) => s.selectConversation);
  const openSourceViewer = useAppStore((s) => s.openSourceViewer);
  const navigate = useNavigate();

  const totalDocs = documents.length;
  const indexedDocs = documents.filter((d) => d.status === 'INDEXED').length;
  const processingDocs = documents.filter((d) => d.status === 'PROCESSING').length;
  const totalConversations = conversations.length;
  const totalQuestions = conversations.reduce(
    (sum, c) => sum + c.messages.filter((m) => m.role === 'USER').length,
    0
  );

  const recentJobs = documents
    .flatMap((doc) =>
      doc.jobs.map((job) => ({
        ...job,
        documentId: doc.id,
        filename: doc.filename,
      }))
    )
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
    .slice(0, 5);

  const handleNewConversation = () => {
    const id = createConversation();
    navigate(`/app/chat/${id}`);
  };

  return (
    <div className="space-y-8">
      {/* A. Welcome Section & Quick Actions */}
      <section className="flex flex-col justify-between gap-5 rounded-xl border border-slate-200 bg-white p-6 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            Welcome back, {user?.name ?? 'Researcher'}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Manage your research corpus, run semantic and hybrid queries, and inspect verified
            page-level citations across every answer.
          </p>
        </div>

        {/* E. Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/app/documents"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload Document
          </Link>
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            New Conversation
          </button>
          <Link
            to="/app/search"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            Explore Search
          </Link>
        </div>
      </section>

      {/* B. Statistics */}
      <section aria-label="Workspace statistics" className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          { label: 'Total Documents', value: totalDocs },
          { label: 'Indexed Documents', value: indexedDocs },
          { label: 'Currently Processing', value: processingDocs },
          { label: 'Conversations', value: totalConversations },
          { label: 'Questions Asked', value: totalQuestions },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{stat.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* C. Recent Documents */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Recent Documents
            </h2>
            <Link
              to="/app/documents"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              Browse all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {documents.slice(0, 5).map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/app/documents/${doc.id}`}
                    className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                  >
                    {doc.filename}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {doc.fileType} · {doc.pageCount} pages · Uploaded {formatShortDate(doc.uploadedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      doc.status === 'INDEXED'
                        ? 'text-emerald-700'
                        : doc.status === 'FAILED'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {doc.status === 'INDEXED' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : doc.status === 'FAILED' ? (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {doc.status}
                  </span>

                  <button
                    type="button"
                    onClick={() => openSourceViewer({ documentId: doc.id, pageNumber: 1 })}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* D. Recent Conversations */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Recent Conversations
            </h2>
            <Link
              to="/app/chat"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              Open chat
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {conversations.slice(0, 4).map((conv) => {
              const lastQuestion = [...conv.messages]
                .reverse()
                .find((m) => m.role === 'USER')?.content;
              return (
                <div key={conv.id} className="px-5 py-3.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">{conv.title}</p>
                    <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                      {formatShortDate(conv.updatedAt)}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-600">
                    {lastQuestion ?? 'No questions asked yet'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      selectConversation(conv.id);
                      navigate(`/app/chat/${conv.id}`);
                    }}
                    className="mt-2 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Open conversation →
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* F. Processing Activity */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Processing Activity &amp; Indexing History
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {recentJobs.map((job) => (
            <div
              key={job.jobId}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-slate-900">{job.filename}</span>
                {job.errorMessage && (
                  <p className="mt-0.5 text-red-700">{job.errorMessage}</p>
                )}
              </div>
              <div className="flex items-center gap-4 tabular-nums shrink-0">
                <span className="font-mono text-slate-500">{formatShortDate(job.startedAt)}</span>
                <span
                  className={`font-semibold ${
                    job.status === 'INDEXED'
                      ? 'text-emerald-700'
                      : job.status === 'FAILED'
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }`}
                >
                  {job.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
