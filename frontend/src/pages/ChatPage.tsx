import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { CitationCard } from '../components/chat/CitationCard';
import { useAppStore } from '../store/useAppStore';
import { ChatMessage } from '../types/domain';
import { formatTime } from '../utils/formatters';

export const ChatPage: React.FC = () => {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const conversations = useAppStore((s) => s.conversations);
  const activeConversationId = useAppStore((s) => s.activeConversationId);
  const documents = useAppStore((s) => s.documents);
  const isGeneratingAnswer = useAppStore((s) => s.isGeneratingAnswer);

  const selectConversation = useAppStore((s) => s.selectConversation);
  const createConversation = useAppStore((s) => s.createConversation);
  const renameConversation = useAppStore((s) => s.renameConversation);
  const deleteConversation = useAppStore((s) => s.deleteConversation);
  const clearConversation = useAppStore((s) => s.clearConversation);
  const updateConversationDocs = useAppStore((s) => s.updateConversationDocs);
  const sendQuestion = useAppStore((s) => s.sendQuestion);
  const regenerateAnswer = useAppStore((s) => s.regenerateAnswer);

  const [question, setQuestion] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');

  useEffect(() => {
    if (conversationId && conversations.some((c) => c.id === conversationId)) {
      selectConversation(conversationId);
    }
  }, [conversationId, conversations, selectConversation]);

  const activeConv =
    conversations.find((c) => c.id === activeConversationId) ?? conversations[0];

  const indexedDocs = documents.filter((d) => d.status === 'INDEXED');

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !activeConv || isGeneratingAnswer) return;
    const prompt = question;
    setQuestion('');
    await sendQuestion(activeConv.id, prompt);
  };

  const handleCopyAnswer = async (msg: ChatMessage) => {
    await navigator.clipboard?.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleCopySources = async (msg: ChatMessage) => {
    const refs = msg.citations
      .map(
        (c) =>
          `[${c.citationNumber}] ${c.documentName} (Page ${c.pageNumber}): "${c.quotedText}"`
      )
      .join('\n');
    await navigator.clipboard?.writeText(refs);
    setCopiedId(`${msg.id}-refs`);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleDocInConversation = (docId: string) => {
    if (!activeConv) return;
    const exists = activeConv.selectedDocumentIds.includes(docId);
    const next = exists
      ? activeConv.selectedDocumentIds.filter((id) => id !== docId)
      : [...activeConv.selectedDocumentIds, docId];
    updateConversationDocs(activeConv.id, next);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Conversation List */}
      <aside className="lg:col-span-3 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <button
            type="button"
            onClick={() => createConversation()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            New Conversation
          </button>

          <div className="mt-4 space-y-1.5">
            {conversations.map((conv) => {
              const active = conv.id === activeConv?.id;
              return (
                <div
                  key={conv.id}
                  className={`group rounded-lg border p-2.5 transition-colors ${
                    active
                      ? 'border-blue-300 bg-blue-50/70'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  {editingTitleId === conv.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            renameConversation(conv.id, titleDraft);
                            setEditingTitleId(null);
                          }
                          if (e.key === 'Escape') setEditingTitleId(null);
                        }}
                        className="w-full rounded border border-blue-500 px-2 py-1 text-xs focus:outline-none"
                        autoFocus
                      />
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => selectConversation(conv.id)}
                        className="flex-1 text-left cursor-pointer min-w-0"
                      >
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {conv.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {conv.messages.length} messages · {conv.selectedDocumentIds.length} docs
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Rename ${conv.title}`}
                          onClick={() => {
                            setEditingTitleId(conv.id);
                            setTitleDraft(conv.title);
                          }}
                          className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${conv.title}`}
                          onClick={() => deleteConversation(conv.id)}
                          className="rounded p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Document Scope Selector */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-display text-xs font-semibold text-slate-950">
            Scoped Documents ({activeConv?.selectedDocumentIds.length ?? 0})
          </h2>
          <p className="mt-1 text-[11px] text-slate-500">
            Only checked indexed documents are searched when answering questions.
          </p>
          <div className="mt-3 space-y-2">
            {indexedDocs.map((doc) => {
              const checked = activeConv?.selectedDocumentIds.includes(doc.id) ?? false;
              return (
                <label
                  key={doc.id}
                  className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleDocInConversation(doc.id)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span className="truncate">{doc.filename}</span>
                </label>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right Column: Conversation Thread */}
      <section className="lg:col-span-9 flex flex-col rounded-xl border border-slate-200 bg-white min-h-[72vh]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold text-slate-950">
              {activeConv?.title}
            </h1>
            <p className="text-xs text-slate-500 tabular-nums">
              {activeConv?.selectedDocumentIds.length ?? 0} document(s) in scope · Preview grounded
              matcher
            </p>
          </div>
          {activeConv && activeConv.messages.length > 0 && (
            <button
              type="button"
              onClick={() => clearConversation(activeConv.id)}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Clear thread
            </button>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {activeConv?.messages.length === 0 ? (
            <div className="mx-auto max-w-lg py-12 text-center">
              <p className="font-display text-base font-semibold text-slate-900">
                Ask an evidence-based question
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                DocuLens retrieves supporting passages from your selected documents and verifies
                every citation. Try asking about Cross-Encoder reranking, clinical retention, or an
                unrelated topic to test insufficient-evidence handling.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {[
                  'What did Cross-Encoder reranking improve?',
                  'How are prompt injection threats handled?',
                  'What was the Q4 stock dividend?',
                ].map((sampleQ) => (
                  <button
                    key={sampleQ}
                    type="button"
                    onClick={() => setQuestion(sampleQ)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 cursor-pointer"
                  >
                    {sampleQ}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeConv?.messages.map((msg) => (
              <div
                key={msg.id}
                className={msg.role === 'USER' ? 'flex justify-end' : 'space-y-3'}
              >
                {msg.role === 'USER' ? (
                  <div className="max-w-2xl rounded-xl bg-slate-900 px-4 py-3 text-sm text-white">
                    <p>{msg.content}</p>
                    <p className="mt-1.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatTime(msg.createdAt)}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                    {msg.evidenceFound === false && (
                      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-amber-800">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        Insufficient Evidence Detected
                      </div>
                    )}

                    <div className="prose prose-sm max-w-none text-slate-800 leading-relaxed">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>

                    {msg.limitations && (
                      <p className="mt-3 text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">Note: </span>
                        {msg.limitations}
                      </p>
                    )}

                    {/* Action Row */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-xs text-slate-500">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleCopyAnswer(msg)}
                          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Copy answer
                        </button>
                        {msg.citations.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleCopySources(msg)}
                            className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            {copiedId === `${msg.id}-refs` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy references
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void regenerateAnswer(activeConv.id, msg.id)}
                          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Regenerate
                        </button>
                      </div>

                      <span className="font-mono tabular-nums">
                        {formatTime(msg.createdAt)}
                        {msg.retrievalLatencyMs ? ` · Retrieval ${msg.retrievalLatencyMs} ms` : ''}
                      </span>
                    </div>

                    {/* Citations */}
                    {msg.citations.length > 0 && (
                      <div className="mt-4 space-y-2.5">
                        <h3 className="text-xs font-semibold text-slate-700">
                          Verified Source Citations ({msg.citations.length})
                        </h3>
                        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                          {msg.citations.map((cit) => (
                            <CitationCard key={cit.id} citation={cit} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {isGeneratingAnswer && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Retrieving passages and verifying citations across selected documents...
            </div>
          )}
        </div>

        {/* Question Input */}
        <form onSubmit={handleAsk} className="border-t border-slate-200 p-4">
          <div className="flex items-end gap-3">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleAsk(e);
                }
              }}
              placeholder="Ask a question grounded in your selected documents..."
              className="flex-1 resize-none rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!question.trim() || isGeneratingAnswer}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Ask
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
