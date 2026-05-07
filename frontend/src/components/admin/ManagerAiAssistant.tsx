// src/components/admin/ManagerAiAssistant.tsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Bot, X, Sparkles, AlertCircle } from 'lucide-react';
import { adminApi } from '@/api/admin';
import type { AiAssistResponse } from '@/types';
import { Spinner, StatusBadge } from '@/components/ui';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/utils/helpers';

export function ManagerAiAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiAssistResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Открытие по Cmd+K или Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Фокус на инпут при открытии
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
      setResult(null);
    }
  }, [isOpen]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    
    setLoading(true);
    try {
      const { data } = await adminApi.aiAssist(query);
      setResult(data);
    } catch {
      // Игнорируем ошибку здесь, можно добавить toast
    } finally {
      setLoading(false);
    }
  };

  const confidenceColors = {
    HIGH: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
    LOW: 'bg-red-100 text-red-800 border-red-200',
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-surface-900/40 backdrop-blur-sm" onClick={() => setIsOpen(false)} />
      
      {/* Modal */}
      <div className="relative w-full max-w-2xl animate-scale-in overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-surface-200 mx-4 flex flex-col max-h-[80vh]">
        {/* Search Input */}
        <form onSubmit={handleSearch} className="relative flex items-center border-b border-surface-200 bg-surface-50 px-4">
          <Search className="h-5 w-5 text-brand-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Спросите ИИ-помощника (например: 'Покажи лучшие заявки из Алматы')..."
            className="w-full bg-transparent px-4 py-4 text-surface-900 placeholder:text-surface-400 focus:outline-none"
          />
          {loading ? (
            <Spinner className="h-5 w-5 text-brand-500" />
          ) : (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block text-xs font-medium text-surface-400 border border-surface-200 rounded px-1.5 py-0.5 bg-white shadow-sm">Enter</span>
              <button type="button" onClick={() => setIsOpen(false)} className="rounded-lg p-1 text-surface-400 hover:bg-surface-200 hover:text-surface-700">
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
        </form>

        {/* Results Area */}
        <div className="overflow-y-auto p-4 flex-1 bg-white">
          {!result && !loading && (
            <div className="py-12 text-center">
              <Sparkles className="mx-auto h-12 w-12 text-brand-200 mb-4" />
              <p className="text-surface-500 font-medium">Чем я могу помочь вам сегодня?</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button onClick={() => setQuery('Топ-5 заявок с AI score > 80')} className="text-xs bg-brand-50 text-brand-700 px-3 py-1.5 rounded-full hover:bg-brand-100 transition-colors">Топ-5 заявок с AI score &gt; 80</button>
                <button onClick={() => setQuery('Заявки ожидающие документов')} className="text-xs bg-brand-50 text-brand-700 px-3 py-1.5 rounded-full hover:bg-brand-100 transition-colors">Ожидающие документов</button>
              </div>
            </div>
          )}

          {result && (
            <div className="animate-fade-in space-y-6">
              {/* Answer */}
              <div className="flex gap-4 items-start">
                <div className="flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-600">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-surface-900">ИИ Ассистент</span>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider flex items-center gap-1", confidenceColors[result.confidence])}>
                      {result.confidence === 'LOW' && <AlertCircle className="h-3 w-3" />}
                      Confidence: {result.confidence}
                    </span>
                  </div>
                  <div className="text-sm text-surface-700 leading-relaxed prose prose-sm max-w-none prose-p:mb-2 prose-ul:my-2 prose-li:my-0.5">
                    <ReactMarkdown>{result.answer}</ReactMarkdown>
                  </div>
                </div>
              </div>

              {/* Applications List */}
              {result.applications?.length > 0 && (
                <div className="pt-4 border-t border-surface-100">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-surface-500 mb-3">Найденные заявки ({result.applications.length})</h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {result.applications.map((app) => (
                      <div
                        key={app.application_id}
                        onClick={() => {
                          setIsOpen(false);
                          navigate(`/review/applications/${app.application_id}`);
                        }}
                        className="group flex flex-col justify-between p-3 rounded-xl border border-surface-200 bg-surface-50 hover:bg-brand-50 hover:border-brand-200 cursor-pointer transition-colors"
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className="font-medium text-surface-900 text-sm group-hover:text-brand-700 truncate">{app.applicant_name}</span>
                          <StatusBadge status={app.status} />
                        </div>
                        <div className="flex justify-between items-end">
                          <span className="text-xs font-mono text-surface-500">#{app.application_id.slice(0,8)}</span>
                          {app.ai_score !== undefined && (
                            <span className="text-xs font-bold text-brand-600 bg-white px-2 py-0.5 rounded-md border shadow-sm">AI Score: {app.ai_score}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        
        {/* Footer info */}
        <div className="bg-surface-50 px-4 py-2 text-xs text-surface-400 border-t border-surface-200 text-center flex items-center justify-between">
          <span>Работает на базе внутренней LLM-модели</span>
          <span className="hidden sm:inline">Нажмите <kbd className="font-mono bg-white border rounded px-1">Esc</kbd> чтобы закрыть</span>
        </div>
      </div>
    </div>
  );
}