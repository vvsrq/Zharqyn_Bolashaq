// src/components/layout/SearchModal.tsx
import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Search, X, FileText, ArrowRight, Loader2, Bot, Sparkles } from 'lucide-react';
import { adminApi } from '@/api/admin';
import type { AdminApplicationListItem } from '@/types';
import { cn } from '@/utils/helpers';

// Status badge colours — keep in sync with the rest of the UI
const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-surface-100 text-surface-600',
  SUBMITTED: 'bg-blue-50 text-blue-700',
  ENT_VERIFIED: 'bg-indigo-50 text-indigo-700',
  UNDER_REVIEW: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-red-50 text-red-700',
  WAITING_DOCUMENTS: 'bg-orange-50 text-orange-700',
};

type Tab = 'search' | 'ai';

export function SearchModal() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminApplicationListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── open / close helpers ────────────────────────────────────────────────
  const openModal = useCallback((targetTab: Tab = 'search') => {
    setOpen(true);
    setTab(targetTab);
    setQuery('');
    setResults([]);
    setActiveIdx(0);
    setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const closeModal = useCallback(() => {
    setOpen(false);
    setQuery('');
    setResults([]);
  }, []);

  // ── keyboard shortcuts ────────────────────────────────────────────────────
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      // ⌘K (Mac) or Ctrl+K (Windows/Linux)
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        open ? closeModal() : openModal('search');
      }
      if (e.key === 'Escape') closeModal();
    };

    // Custom event fired by the Header search button
    const handleOpenSearch = () => { if (!open) openModal('search'); };

    document.addEventListener('keydown', handleKeydown);
    document.addEventListener('open-search', handleOpenSearch);
    return () => {
      document.removeEventListener('keydown', handleKeydown);
      document.removeEventListener('open-search', handleOpenSearch);
    };
  }, [open, openModal, closeModal]);

  // ── search with debounce ────────────────────────────────────────────────
  useEffect(() => {
    if (tab !== 'search') return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await adminApi.getApplications({ search: query.trim(), limit: 8 });
        setResults(data.content ?? []);
        setActiveIdx(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, tab]);

  // ── keyboard navigation inside modal ───────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      navigate(`/admin/applications/${results[activeIdx].id}`);
      closeModal();
    }
  };

  const handleSelect = (item: AdminApplicationListItem) => {
    navigate(`/admin/applications/${item.id}`);
    closeModal();
  };

  // ── switch to AI tab ───────────────────────────────────────────────────
  const handleOpenAi = () => {
    closeModal();
    // small delay so modal fade-out looks nice
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent('open-ai-search'));
    }, 80);
  };

  if (!open) return null;

  return (
    // backdrop — semi-transparent, no ugly top bar
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
      onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}
    >
      {/* overlay */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" />

      {/* panel */}
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-surface-200/80 bg-white shadow-2xl animate-[fadeSlideIn_0.15s_ease-out]">

        {/* ── Tabs ─────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-1 border-b border-surface-100 bg-surface-50/70 px-3 pt-2 pb-0">
          <button
            onClick={() => { setTab('search'); setTimeout(() => inputRef.current?.focus(), 30); }}
            className={cn(
              'flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors border-b-2',
              tab === 'search'
                ? 'border-brand-500 text-brand-700 bg-white'
                : 'border-transparent text-surface-500 hover:text-surface-700'
            )}
          >
            <Search className="h-3.5 w-3.5" />
            {t('search.tabSearch', 'Поиск')}
          </button>
          <button
            onClick={() => setTab('ai')}
            className={cn(
              'flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors border-b-2',
              tab === 'ai'
                ? 'border-brand-500 text-brand-700 bg-white'
                : 'border-transparent text-surface-500 hover:text-surface-700'
            )}
          >
            <Bot className="h-3.5 w-3.5" />
            {t('search.tabAi', 'AI Поиск')}
          </button>
        </div>

        {/* ── Search tab ───────────────────────────────────────────────── */}
        {tab === 'search' && (
          <>
            {/* input row */}
            <div className="flex items-center gap-3 px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-surface-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t('search.placeholder', 'Поиск по имени, ИИН или ID заявки...')}
                className="flex-1 bg-transparent text-sm text-surface-900 placeholder-surface-400 outline-none"
              />
              {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-500" />}
              <button
                onClick={closeModal}
                className="rounded-lg p-1 text-surface-400 hover:bg-surface-100 hover:text-surface-700 transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* results */}
            {results.length > 0 && (
              <ul className="max-h-72 overflow-y-auto py-1 border-t border-surface-100">
                {results.map((item, idx) => (
                  <li key={item.id}>
                    <button
                      className={cn(
                        'flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors',
                        idx === activeIdx ? 'bg-brand-50' : 'hover:bg-surface-50'
                      )}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => handleSelect(item)}
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-600">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-surface-900">
                          {item.applicantName || '—'}
                        </p>
                        <p className="truncate text-xs text-surface-400">
                          ИИН: {item.iin} · {new Date(item.createdAt).toLocaleDateString('ru-RU')}
                        </p>
                      </div>
                      <span className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                        STATUS_COLORS[item.status] ?? 'bg-surface-100 text-surface-500'
                      )}>
                        {item.status}
                      </span>
                      <ArrowRight className={cn(
                        'h-3.5 w-3.5 shrink-0 text-surface-300 transition-colors',
                        idx === activeIdx && 'text-brand-500'
                      )} />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* empty state */}
            {!loading && query.trim() && results.length === 0 && (
              <div className="border-t border-surface-100 px-4 py-8 text-center text-sm text-surface-400">
                {t('search.noResults', 'Ничего не найдено по «{{q}}»', { q: query })}
              </div>
            )}

            {/* hint */}
            {!query && (
              <div className="border-t border-surface-100 px-4 py-5 text-center text-xs text-surface-400">
                {t('search.hint', 'Начните вводить имя, ИИН или ID заявки')}
              </div>
            )}
          </>
        )}

        {/* ── AI Search tab ─────────────────────────────────────────────── */}
        {tab === 'ai' && (
          <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 shadow-lg">
              <Sparkles className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-surface-900">
                {t('search.aiTitle', 'AI Ассистент менеджера')}
              </p>
              <p className="mt-1 text-xs text-surface-500 max-w-xs mx-auto">
                {t('search.aiDesc', 'Задайте вопрос на естественном языке — ИИ найдёт нужные заявки и покажет аналитику.')}
              </p>
            </div>
            <div className="flex flex-col gap-2 w-full max-w-xs text-left">
              {[
                'Топ-5 заявок по ЕНТ баллам',
                'Средний балл AI по регионам',
                'Сколько заявок одобрено?',
              ].map((ex) => (
                <div key={ex} className="rounded-lg border border-surface-200 bg-surface-50 px-3 py-2 text-xs text-surface-600">
                  {ex}
                </div>
              ))}
            </div>
            <button
              onClick={handleOpenAi}
              className="mt-2 flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:shadow-lg hover:scale-[1.02] active:scale-100"
            >
              <Bot className="h-4 w-4" />
              {t('search.openAi', 'Открыть AI чат')}
            </button>
          </div>
        )}

        {/* footer hints */}
        <div className="flex items-center gap-4 border-t border-surface-100 bg-surface-50/80 px-4 py-2 text-[11px] text-surface-400">
          {tab === 'search' ? (
            <>
              <span><kbd className="font-mono">↑↓</kbd> навигация</span>
              <span><kbd className="font-mono">↵</kbd> открыть</span>
            </>
          ) : (
            <span><kbd className="font-mono">↵</kbd> открыть чат</span>
          )}
          <span className="ml-auto"><kbd className="font-mono">Esc</kbd> закрыть</span>
        </div>
      </div>
    </div>
  );
}
