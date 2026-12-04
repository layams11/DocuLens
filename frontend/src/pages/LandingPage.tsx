import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Lock,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { TopNavLanding } from '../components/layout/TopNavLanding';
import { BrandMark } from '../components/layout/BrandMark';
import { useAppStore } from '../store/useAppStore';

const VERIFICATION_DEMOS = [
  {
    citation: 1,
    document: 'Enterprise_RAG_Evaluation_Study.pdf',
    page: 8,
    claim: 'Cross-Encoder reranking improved Recall@5 from 0.74 to 0.89 over top-10 retrieval.',
    excerptPrefix:
      'The proposed approach was evaluated through a series of controlled experiments comparing vector-only retrieval, vector search with Cross-Encoder reranking, and hybrid BM25 plus vector fusion. ',
    excerptHighlight:
      'Adding Cross-Encoder reranking over the top 10 retrieved candidates improved Recall@5 from 0.74 to 0.89 and reduced unsupported claims by 61%.',
    score: '94%',
  },
  {
    citation: 2,
    document: 'Enterprise_RAG_Evaluation_Study.pdf',
    page: 11,
    claim: 'Queries below the 0.35 relevance floor trigger explicit abstention instead of fabrication.',
    excerptPrefix: 'To prevent unverified parametric generation on sparse corpora, ',
    excerptHighlight:
      'when maximum reranked similarity falls below 0.35, abstention is enforced rather than allowing unconstrained parametric synthesis.',
    score: '89%',
  },
  {
    citation: 3,
    document: 'Clinical_Trial_Governance_Brief.docx',
    page: 3,
    claim: 'Dosage-table boundaries achieved tighter provenance with 400-token / 60-overlap windows.',
    excerptPrefix: 'Regulatory retrieval requires exact identifier matching combined with dense context. ',
    excerptHighlight:
      'Our internal evaluation found that a 400-token chunk size with 60-token overlap yielded tighter citation boundaries for dosage tables than 500-token windows.',
    score: '91%',
  },
];

export const LandingPage: React.FC = () => {
  const user = useAppStore((s) => s.user);
  const loginDemo = useAppStore((s) => s.loginDemo);
  const navigate = useNavigate();
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);

  const activeDemo = VERIFICATION_DEMOS[activeDemoIdx];

  const handleQuickExplore = () => {
    if (!user) {
      loginDemo();
    }
    navigate('/app/overview');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 1. Navigation Bar */}
      <TopNavLanding isAuthenticated={Boolean(user)} />

      {/* 2. Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-6 py-16 lg:grid-cols-12 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              Evidence-Based Document Intelligence
            </p>
            <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl text-balance leading-[1.12]">
              Your Documents. Your Answers. Every Source Verified.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              An intelligent document research assistant that transforms scattered documents into
              searchable knowledge and delivers evidence-backed answers you can verify.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleQuickExplore}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Exploring
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                See How It Works
              </a>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
              <span>PDF, DOCX &amp; TXT ingestion</span>
              <span aria-hidden="true">·</span>
              <span>384-dim BAAI/bge-small-en-v1.5 vectors</span>
              <span aria-hidden="true">·</span>
              <span>Click-to-page citation highlighting</span>
            </div>
          </div>

          {/* Dominant Focal Preview Panel */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="rounded-xl border border-slate-200 bg-slate-900 p-6 text-slate-100">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-xs text-slate-400">
                <span className="font-medium text-slate-200">Verified Synthesis Preview</span>
                <span className="font-mono tabular-nums">3 sources scoped</span>
              </div>

              <div className="mt-4 space-y-4">
                <div className="rounded-lg bg-slate-800/80 px-4 py-3 text-sm text-slate-200">
                  How did Cross-Encoder reranking impact Recall@5 and unsupported claims?
                </div>

                <div className="space-y-3 text-sm leading-relaxed text-slate-200">
                  <p>
                    Reranking the top 10 retrieved candidates improved{' '}
                    <span className="font-semibold text-white">Recall@5 from 0.74 to 0.89</span> and
                    reduced unsupported claims by{' '}
                    <span className="font-semibold text-white">61%</span>{' '}
                    <span className="font-mono text-xs text-blue-300">[1]</span>.
                  </p>
                  <p className="text-xs text-slate-400">
                    When similarity falls below 0.35, DocuLens abstains explicitly instead of
                    guessing <span className="font-mono text-blue-300">[2]</span>.
                  </p>
                </div>

                <div className="rounded-lg border border-slate-700 bg-slate-950/60 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-blue-300">
                      [1] Enterprise_RAG_Evaluation_Study.pdf
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">Page 8</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    “Adding Cross-Encoder reranking over the top 10 retrieved candidates improved
                    Recall@5 from 0.74 to 0.89...”
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Project Introduction */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid grid-cols-1 gap-8 border-b border-slate-200 pb-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
              Built for verifiable research, not ungrounded chat
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-4 text-base leading-relaxed text-slate-600">
            <p>
              Standard chatbots blend document snippets with model guesswork, making it nearly
              impossible to tell which sentence came from your corpus and which was invented.
            </p>
            <p>
              DocuLens enforces strict source traceability across every layer: documents are parsed
              with page-level provenance, indexed into user-isolated Qdrant collections, reranked for
              precision, and verified chunk-by-chunk before a citation ever reaches your screen.
            </p>
          </div>
        </div>
      </section>

      {/* 4. How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-6 pb-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            How DocuLens turns files into inspectable answers
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Every query traverses a deterministic four-stage retrieval and verification pipeline.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01. Ingest & Chunk',
              detail:
                'Upload PDF, DOCX, or TXT files. SHA-256 checksums prevent duplicates while PyMuPDF preserves page numbers and character offsets across 500-token windows.',
            },
            {
              step: '02. Index Embeddings',
              detail:
                'Chunks are encoded with BAAI/bge-small-en-v1.5 (384 dimensions) and stored in Qdrant with mandatory user_id and document_id ownership metadata.',
            },
            {
              step: '03. Retrieve & Rerank',
              detail:
                'Top-10 candidates from semantic and BM25 hybrid retrieval are scored by a Cross-Encoder reranker to isolate the 3–5 highest-evidence passages.',
            },
            {
              step: '04. Verify & Inspect',
              detail:
                'Gemini synthesizes structured JSON citations that are validated against retrieved chunks. Click any citation to jump directly to that page.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <h3 className="font-display text-base font-semibold text-slate-950">{item.step}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Main Features (Asymmetric Bento Grid) */}
      <section id="features" className="border-y border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Core capabilities engineered for accuracy
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-7">
              <div className="flex items-center gap-2.5 text-blue-700">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  Verifiable Source Citations &amp; PDF Page Navigation
                </h3>
              </div>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
                Every factual claim renders alongside a source card showing the document filename,
                exact page number, and quoted passage. Selecting “View source” opens the original
                document directly on that page with the supporting text highlighted.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-7">
              <div className="flex items-center gap-2.5 text-blue-700">
                <Lock className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  Insufficient-Evidence Abstention
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                When retrieved context falls below relevance thresholds, DocuLens explicitly states
                that sufficient evidence is unavailable rather than inventing an answer.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-7">
              <div className="flex items-center gap-2.5 text-blue-700">
                <Search className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  Semantic, Keyword &amp; Hybrid Search
                </h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Combine conceptual vector similarity with exact BM25 keyword matching and filter
                across documents, file types, page ranges, and relevance scores.
              </p>
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-7">
              <div className="flex items-center gap-2.5 text-blue-700">
                <GitCompare className="h-5 w-5" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  Multi-Document Comparison &amp; Contradiction Detection
                </h3>
              </div>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
                Select two or more documents to surface shared findings, methodological differences,
                and conflicting claims—each organized by document with independent citations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Source Verification Demonstration */}
      <section id="verification" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Interactive source verification demonstration
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Select any citation below to inspect how DocuLens links claims directly to the source
            page and highlights the exact supporting passage.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            {VERIFICATION_DEMOS.map((item, idx) => {
              const active = idx === activeDemoIdx;
              return (
                <button
                  key={item.citation}
                  type="button"
                  onClick={() => setActiveDemoIdx(idx)}
                  className={`w-full rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-700 bg-blue-50/60'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-blue-700">
                      Citation [{item.citation}] · Page {item.page}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Match {item.score}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-900">{item.claim}</p>
                  <p className="mt-1 text-xs text-slate-500 truncate">{item.document}</p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-900">{activeDemo.document}</span>
              <span className="font-mono tabular-nums">Page {activeDemo.page}</span>
            </div>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-6 text-sm leading-relaxed text-slate-700">
              <p>
                {activeDemo.excerptPrefix}
                <mark className="rounded bg-blue-100 px-1 py-0.5 font-medium text-slate-950">
                  {activeDemo.excerptHighlight}
                </mark>
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Verified against retrieved chunk metadata</span>
              <button
                type="button"
                onClick={handleQuickExplore}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Open full PDF viewer in workspace →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Supported Document Formats */}
      <section id="formats" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950">
            Supported document formats
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: FileText,
                format: 'PDF Documents',
                engine: 'PyMuPDF Extraction',
                note: 'Preserves exact page numbers, text layers, and character offsets, with explicit detection of password-protected or empty scans.',
              },
              {
                icon: FileSpreadsheet,
                format: 'Word Documents (.docx)',
                engine: 'python-docx Parser',
                note: 'Extracts structured paragraphs and governance sections cleanly into 500-token overlapping retrieval chunks.',
              },
              {
                icon: FileCode2,
                format: 'Plain Text (.txt)',
                engine: 'UTF-8 Normalization',
                note: 'Ingests technical logs, threat models, and research notes with zero formatting overhead and fast indexing.',
              },
            ].map((fmt) => {
              const Icon = fmt.icon;
              return (
                <div key={fmt.format} className="rounded-xl border border-slate-200 bg-slate-50 p-6">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-5 w-5 text-blue-700" aria-hidden="true" />
                    <h3 className="font-display text-base font-semibold text-slate-950">
                      {fmt.format}
                    </h3>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-500">{fmt.engine}</p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{fmt.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Benefits */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950">
              Why research teams choose DocuLens
            </h2>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {[
              {
                title: 'Zero Unverified Claims',
                body: 'Citations are checked against retrieved chunks before display, eliminating fabricated document titles or page numbers.',
              },
              {
                title: 'Tenant-Isolated Ownership',
                body: 'Every search and RAG query filters vectors using document ownership validated by the Spring Boot security layer.',
              },
              {
                title: 'SHA-256 Deduplication',
                body: 'Identical file uploads are detected immediately via cryptographic checksums, keeping indexes clean and deterministic.',
              },
              {
                title: 'Measurable Retrieval Quality',
                body: 'Track Recall@K, citation validation rate, and insufficient-evidence frequency instead of relying on subjective impressions.',
              },
            ].map((b) => (
              <div key={b.title} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-blue-700 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">{b.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{b.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Call-To-Action */}
      <section className="bg-slate-900 py-16 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl text-balance">
              Inspect your first verified research workspace
            </h2>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Explore the full DocuLens workspace with sample research papers, interactive citations,
              multi-document comparison, and PDF source inspection.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleQuickExplore}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              Start Exploring
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <BrandMark />
            <p className="mt-2 text-xs text-slate-500">
              Evidence-based document intelligence and source-traceable RAG.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-slate-900">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#verification" className="hover:text-slate-900">
              Source Verification
            </a>
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <span className="text-slate-400">© 2026 DocuLens</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
