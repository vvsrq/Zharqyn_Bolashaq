import type { AiAnalysisDetail } from '@/types';
import { AlertTriangle, BrainCircuit, CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import { formatDateTime } from '@/utils/helpers';

interface AiAnalysisCardProps {
  aiAnalysis?: AiAnalysisDetail | null;
  compact?: boolean;
}

export function AiAnalysisCard({ aiAnalysis, compact = false }: AiAnalysisCardProps) {
  const analysisData = aiAnalysis?.analysisData;
  const isReady = aiAnalysis?.status === 'SUCCESS' && analysisData;
  const isUnavailable = aiAnalysis?.status === 'UNAVAILABLE';

  return (
    <div className="card">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-xl text-surface-800">
            <BrainCircuit className="h-5 w-5 text-brand-600" />
            AI Analysis Card
          </h3>
          <p className="mt-1 text-sm text-surface-500">
            AI-подсказки для reviewer. Финальное решение всегда принимает человек.
          </p>
        </div>
        {aiAnalysis?.generatedAt && (
          <span className="text-xs text-surface-400">{formatDateTime(aiAnalysis.generatedAt)}</span>
        )}
      </div>

      {!aiAnalysis && (
        <div className="rounded-xl border border-dashed border-surface-200 bg-surface-50 p-4 text-sm text-surface-500">
          AI-анализ пока не получен по этой заявке.
        </div>
      )}

      {aiAnalysis?.status === 'PENDING' && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          <Clock3 className="h-4 w-4" />
          Анализ ещё выполняется.
        </div>
      )}

      {isUnavailable && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <div className="mb-1 flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            AI-сервис сейчас недоступен
          </div>
          <p>{aiAnalysis?.errorMessage || 'Не удалось получить результат анализа.'}</p>
        </div>
      )}

      {aiAnalysis?.status === 'FAILED' && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <div className="mb-1 flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            Анализ завершился ошибкой
          </div>
          <p>{aiAnalysis.errorMessage || 'Сервис не смог подготовить structured output.'}</p>
        </div>
      )}

      {isReady && (
        <div className="space-y-4">
          <div className="rounded-xl bg-surface-50 p-4">
            <p className="mb-2 text-sm font-semibold text-surface-700">Краткое summary</p>
            <p className="whitespace-pre-wrap text-sm text-surface-600">
              {analysisData.summary || 'Summary не сгенерирован.'}
            </p>
          </div>

          <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            <div className="rounded-xl bg-surface-50 p-4">
              <p className="mb-2 text-sm font-semibold text-surface-700">Извлечённые достижения</p>
              {analysisData.extractedAchievements?.length ? (
                <ul className="space-y-2 text-sm text-surface-600">
                  {analysisData.extractedAchievements.map((item, index) => (
                    <li key={`${item}-${index}`} className="flex gap-2">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-surface-500">AI не выделил отдельные достижения.</p>
              )}
            </div>

            <div className="rounded-xl bg-surface-50 p-4">
              <p className="mb-2 text-sm font-semibold text-surface-700">Заявленные цели</p>
              <p className="whitespace-pre-wrap text-sm text-surface-600">
                {analysisData.statedGoals || 'Цели не выделены.'}
              </p>
            </div>
          </div>

          <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="mb-2 text-sm font-semibold text-amber-900">Missing information flags</p>
              {analysisData.missingInformationFlags?.length ? (
                <ul className="space-y-2 text-sm text-amber-800">
                  {analysisData.missingInformationFlags.map((item, index) => (
                    <li key={`${item}-${index}`} className="flex gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-amber-800/80">Пропуски не обнаружены.</p>
              )}
            </div>

            <div className="rounded-xl bg-orange-50 p-4">
              <p className="mb-2 text-sm font-semibold text-orange-900">Consistency warnings</p>
              {analysisData.consistencyWarnings?.length ? (
                <ul className="space-y-2 text-sm text-orange-800">
                  {analysisData.consistencyWarnings.map((item, index) => (
                    <li key={`${item}-${index}`} className="flex gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-orange-800/80">Существенных предупреждений нет.</p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand-800">
              <CheckCircle2 className="h-4 w-4" />
              Reviewer support notes
            </p>
            <p className="whitespace-pre-wrap text-sm text-brand-900/80">
              {analysisData.reviewerSupportNotes || 'Дополнительные notes не сформированы.'}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-brand-800/80">
              Эти observations сгенерированы AI-системой и могут быть неполными или неточными.
              Они помогают review-процессу, но не являются рекомендацией или оценкой.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
