import { useState, useEffect, useRef, useCallback, FormEvent, KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Bot,
  X,
  Sparkles,
  AlertCircle,
  Plus,
  Trash2,
  MessageSquare,
  Loader2,
  ChevronDown,
  ChevronRight,
  User as UserIcon,
} from 'lucide-react';
import { adminApi } from '@/api/admin';
import type {
  AiAssistResponse,
  ApplicationRef,
  ChatMessage,
  ChatSummary,
  AiConfidence,
} from '@/types';
import { Spinner, StatusBadge } from '@/components/ui';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/utils/helpers';

const CONFIDENCE_BADGE: Record<AiConfidence, string> = {
  HIGH: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-red-100 text-red-800 border-red-200',
};

function relativeDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
}

export function ManagerAiAssistant() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const SUGGESTIONS = [
    t('admin.aiAssistant.suggestion1'),
    t('admin.aiAssistant.suggestion2'),
    t('admin.aiAssistant.suggestion3'),
    t('admin.aiAssistant.suggestion4'),
  ];
  const [query, setQuery] = useState('');
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeMessages, setActiveMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [chatsLoading, setChatsLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  // Открытие по Cmd/Ctrl+K
  useEffect(() => {
    const handler = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((v) => !v);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen]);

  // При открытии — фокус и подгрузка списка чатов
  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 80);
    void refreshChats();
  }, [isOpen]);

  // Скролл вниз при новом сообщении
  useEffect(() => {
    if (activeMessages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages.length]);

  const refreshChats = useCallback(async () => {
    setChatsLoading(true);
    try {
      const { data } = await adminApi.listChats();
      setChats(data);
    } catch {
      // silent — список просто будет пустым
    } finally {
      setChatsLoading(false);
    }
  }, []);

  const openChat = useCallback(async (chatId: string) => {
    setActiveChatId(chatId);
    setLoadingChat(true);
    try {
      const { data } = await adminApi.getChat(chatId);
      setActiveMessages(data.messages);
    } catch {
      setActiveMessages([]);
    } finally {
      setLoadingChat(false);
    }
  }, []);

  const startNewChat = useCallback(() => {
    setActiveChatId(null);
    setActiveMessages([]);
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 30);
  }, []);

  const removeChat = useCallback(
    async (chatId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (!confirm(t('admin.aiAssistant.confirmDelete'))) return;
      try {
        await adminApi.deleteChat(chatId);
        setChats((prev) => prev.filter((c) => c.id !== chatId));
        if (activeChatId === chatId) {
          startNewChat();
        }
      } catch {
        // ignore
      }
    },
    [activeChatId, startNewChat]
  );

  const handleSubmit = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();
      const trimmed = query.trim();
      if (!trimmed || sending) return;

      // Optimistic user message
      const optimisticUser: ChatMessage = {
        id: `tmp-${Date.now()}`,
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      };
      setActiveMessages((prev) => [...prev, optimisticUser]);
      setQuery('');
      setSending(true);

      try {
        const { data } = await adminApi.aiAssist(trimmed, activeChatId ?? undefined);
        const assistantMsg = aiResponseToMessage(data);
        setActiveMessages((prev) => [...prev, assistantMsg]);
        if (!activeChatId) {
          setActiveChatId(data.conversation_id);
        }
        await refreshChats();
      } catch {
        setActiveMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: t('admin.aiAssistant.errorMessage'),
            confidence: 'LOW',
            created_at: new Date().toISOString(),
          },
        ]);
      } finally {
        setSending(false);
        setTimeout(() => inputRef.current?.focus(), 30);
      }
    },
    [activeChatId, query, refreshChats, sending]
  );

  const handleInputKey = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit]
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[6vh]">
      <div
        className="absolute inset-0 bg-surface-900/40 backdrop-blur-sm"
        onClick={() => setIsOpen(false)}
      />
      <div className="relative mx-4 flex max-h-[88vh] w-full max-w-5xl animate-scale-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-surface-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-surface-200 bg-surface-50 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-brand-600" />
            <span className="text-sm font-semibold text-surface-900">{t('admin.aiAssistant.header')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-surface-400 sm:inline">
              <kbd className="rounded border bg-white px-1 font-mono">Esc</kbd> {t('admin.aiAssistant.esc')}
            </span>
            <button
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-1 text-surface-400 transition-colors hover:bg-surface-200 hover:text-surface-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <aside className="hidden w-64 flex-col border-r border-surface-200 bg-surface-50/60 sm:flex">
            <button
              onClick={startNewChat}
              className="m-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-brand-300 bg-white px-3 py-2 text-sm font-medium text-brand-700 transition-colors hover:border-brand-500 hover:bg-brand-50"
            >
              <Plus className="h-4 w-4" />
              {t('admin.aiAssistant.newChat')}
            </button>
            <div className="flex-1 overflow-y-auto px-2 pb-2">
              {chatsLoading ? (
                <div className="flex justify-center py-6">
                  <Spinner className="h-5 w-5 text-brand-500" />
                </div>
              ) : chats.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-surface-400">
                  {t('admin.aiAssistant.noChats')}
                </p>
              ) : (
                <ul className="space-y-1">
                  {chats.map((c) => {
                    const active = c.id === activeChatId;
                    return (
                      <li key={c.id}>
                        <button
                          onClick={() => openChat(c.id)}
                          className={cn(
                            'group flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                            active
                              ? 'bg-brand-100 text-brand-900'
                              : 'text-surface-700 hover:bg-surface-200/70'
                          )}
                        >
                          <MessageSquare className="h-3.5 w-3.5 flex-shrink-0 opacity-60" />
                          <span className="flex-1 truncate">{c.title}</span>
                          <span className="text-[10px] text-surface-400">
                            {relativeDate(c.updated_at)}
                          </span>
                          <span
                            onClick={(e) => removeChat(c.id, e)}
                            className="rounded p-1 text-surface-400 opacity-0 hover:bg-red-100 hover:text-red-600 group-hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Thread */}
          <section className="flex flex-1 flex-col bg-white min-w-0">
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {loadingChat ? (
                <div className="flex h-full items-center justify-center">
                  <Spinner className="h-6 w-6 text-brand-500" />
                </div>
              ) : activeMessages.length === 0 ? (
                <EmptyState onPick={(text) => setQuery(text)} suggestions={SUGGESTIONS} title={t('admin.aiAssistant.emptyTitle')} />
              ) : (
                <ul className="space-y-5">
                  {activeMessages.map((m) => (
                    <li key={m.id}>
                      <MessageBubble message={m} onOpenApp={(id) => {
                        setIsOpen(false);
                        navigate(`/review/applications/${id}`);
                      }} />
                    </li>
                  ))}
                  {sending && (
                    <li>
                      <div className="flex items-center gap-3 text-sm text-surface-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t('admin.aiAssistant.thinking')}
                      </div>
                    </li>
                  )}
                  <div ref={threadEndRef} />
                </ul>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              className="border-t border-surface-200 bg-surface-50 px-4 py-3"
            >
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleInputKey}
                  rows={1}
                  placeholder={t('admin.aiAssistant.placeholder')}
                  className="min-h-[42px] max-h-32 flex-1 resize-none rounded-lg border border-surface-200 bg-white px-3 py-2 text-sm text-surface-900 placeholder:text-surface-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
                />
                <button
                  type="submit"
                  disabled={sending || !query.trim()}
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? <Spinner className="h-4 w-4" /> : t('admin.aiAssistant.send')}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function aiResponseToMessage(r: AiAssistResponse): ChatMessage {
  // Бэкенд кладёт raw_rows отдельно — упакуем в поле applications для UI,
  // если application_id присутствует.
  return {
    id: r.message_id,
    role: 'assistant',
    content: r.answer,
    sql_used: r.sql_used,
    applications: r.applications?.length
      ? r.applications
      : (r.raw_rows ?? []).filter((row) => row.application_id).map((row) => row as ApplicationRef),
    confidence: r.confidence,
    created_at: r.created_at,
  };
}

function EmptyState({ onPick, suggestions, title }: { onPick: (text: string) => void; suggestions: string[]; title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center py-12 text-center">
      <Sparkles className="mb-3 h-10 w-10 text-brand-300" />
      <p className="text-sm font-medium text-surface-600">{title}</p>
      <div className="mt-4 flex max-w-md flex-wrap justify-center gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onPick(s)}
            className="rounded-full bg-brand-50 px-3 py-1.5 text-xs text-brand-700 transition-colors hover:bg-brand-100"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  onOpenApp,
}: {
  message: ChatMessage;
  onOpenApp: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [showSql, setShowSql] = useState(false);
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex items-start gap-3">
        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-surface-200 text-surface-600">
          <UserIcon className="h-4 w-4" />
        </div>
        <div className="flex-1 rounded-xl bg-surface-100 px-3 py-2 text-sm text-surface-800 whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  const apps = message.applications ?? [];

  return (
    <div className="flex items-start gap-3">
      <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-600">
        <Bot className="h-4 w-4" />
      </div>
      <div className="flex-1 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-surface-700">{t('admin.aiAssistant.label')}</span>
          {message.confidence && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                CONFIDENCE_BADGE[message.confidence]
              )}
            >
              {message.confidence === 'LOW' && <AlertCircle className="h-3 w-3" />}
              {message.confidence}
            </span>
          )}
        </div>
        <div className="prose prose-sm max-w-none text-sm leading-relaxed text-surface-800 prose-p:mb-2 prose-ul:my-2 prose-li:my-0.5">
          <ReactMarkdown>{message.content}</ReactMarkdown>
        </div>

        {apps.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {apps.slice(0, 6).map((app) => {
              if (!app.application_id) return null;
              return (
                <button
                  key={app.application_id}
                  onClick={() => onOpenApp(app.application_id!)}
                  className="group flex flex-col gap-1 rounded-xl border border-surface-200 bg-surface-50 p-3 text-left transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="truncate text-sm font-medium text-surface-900 group-hover:text-brand-700">
                      {app.applicant_name || '—'}
                    </span>
                    {app.status && <StatusBadge status={app.status as never} />}
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-surface-400">
                      #{app.application_id.slice(0, 8)}
                    </span>
                    {(app.reviewer_total_score ?? app.ai_score) !== undefined && (
                      <span className="rounded-md border bg-white px-1.5 py-0.5 font-bold text-brand-600 shadow-sm">
                        {app.reviewer_total_score ?? app.ai_score}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {message.sql_used && (
          <div className="rounded-lg border border-surface-200 bg-surface-50/60">
            <button
              onClick={() => setShowSql((v) => !v)}
              className="flex w-full items-center gap-1 px-2.5 py-1.5 text-left text-xs font-medium text-surface-500 hover:text-surface-700"
            >
              {showSql ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              {t('admin.aiAssistant.sqlToggle')}
            </button>
            {showSql && (
              <pre className="overflow-x-auto px-3 pb-2 pt-1 text-[11px] leading-snug text-surface-700">
                {message.sql_used}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
