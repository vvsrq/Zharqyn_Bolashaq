import { useTranslation } from 'react-i18next';
import type { AiAnalysisDetail } from '@/types';
import { AlertTriangle, BrainCircuit, CheckCircle2, RefreshCw, Sparkles, Target } from 'lucide-react';
import { AI_TIER_COLORS, cn } from '@/utils/helpers';

interface AiAnalysisCardProps {
  aiAnalysis?: AiAnalysisDetail | null;
  compact?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function AiAnalysisCard({ aiAnalysis, compact = false, onRefresh, refreshing = false }: AiAnalysisCardProps) {
  const { t } = useTranslation();
  const analysisData = aiAnalysis?.analysisData;
  const isReady = aiAnalysis?.status === 'SUCCESS' && analysisData;
  const hasSnapshot = Boolean(aiAnalysis);

  const scrollToAnchor = (flag: string) => {
    const lower = flag.toLowerCase();
    let targetId = 'data-documents';

    if (lower.includes('social') || lower.includes('status')) targetId = 'data-personal';
    else if (lower.includes('gpa') || lower.includes('ent') || lower.includes('education')) targetId = 'data-education';
    else if (lower.includes('achievement') || lower.includes('olympiad')) targetId = 'data-achievements';
    else if (lower.includes('essay') || lower.includes('motivation') || lower.includes('goal')) targetId = 'data-narrative';

    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('animate-pulse', 'ring-4', 'ring-brand-500', 'rounded-xl');
      setTimeout(() => el.classList.remove('animate-pulse', 'ring-4', 'ring-brand-500', 'rounded-xl'), 1500);
    }
  };

  return (
    <div className={cn("card border-brand-200 shadow-md", !compact && "sticky top-24")}>
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700">
          <BrainCircuit className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-lg text-surface-900">{t('reviewer.aiCard.title')}</h3>
          <p className="text-xs text-surface-500">{t('reviewer.aiCard.advisory')}</p>
        </div>
        {onRefresh && hasSnapshot && (
          <button
            onClick={onRefresh}
            disabled={refreshing}
            title={t('reviewer.aiCard.refreshTooltip')}
            className="rounded-lg border border-surface-200 bg-white p-2 text-surface-500 transition-colors hover:border-brand-300 hover:text-brand-600 disabled:opacity-50"
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </button>
        )}
      </div>

      {!hasSnapshot && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 p-5 text-center">
          <Sparkles className="h-8 w-8 text-brand-400" />
          <p className="text-sm text-surface-600">{t('reviewer.aiCard.notLoaded')}</p>
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={refreshing}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm disabled:opacity-50"
            >
              {refreshing ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {t('reviewer.aiCard.loading')}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {t('reviewer.aiCard.load')}
                </>
              )}
            </button>
          )}
        </div>
      )}

      {hasSnapshot && !isReady && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900">
          {aiAnalysis?.status === 'PROCESSING' && (
            <p>{t('reviewer.aiCard.processing')}</p>
          )}
          {aiAnalysis?.status === 'FAILED' && (
            <p>{t('reviewer.aiCard.failed')}</p>
          )}
          {aiAnalysis?.status === 'UNAVAILABLE' && (
            <p>{aiAnalysis?.errorMessage || t('reviewer.aiCard.unavailable')}</p>
          )}
          {!['PROCESSING', 'FAILED', 'UNAVAILABLE'].includes(aiAnalysis?.status ?? '') && (
            <p>{aiAnalysis?.errorMessage || t('reviewer.aiCard.statusFallback', { status: aiAnalysis?.status })}</p>
          )}
        </div>
      )}

      {isReady && analysisData && (
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-xl bg-surface-50 p-4">
            <div>
              <p className="text-sm font-semibold text-surface-700">{t('reviewer.aiCard.finalScore')}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-display text-3xl text-brand-600">{analysisData.score || 0}</span>
                <span className="text-sm text-surface-400">{t('reviewer.aiCard.of100')}</span>
              </div>
            </div>
            {analysisData.tier && (
              <span className={cn('rounded-full border px-3 py-1 font-bold text-sm tracking-wide', AI_TIER_COLORS[analysisData.tier])}>
                {analysisData.tier}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-surface-500">{t('reviewer.aiCard.criteria')}</p>
            {analysisData.perCriterionScores && Object.entries(analysisData.perCriterionScores).map(([criterion, score]) => (
              <details key={criterion} className="group rounded-lg border border-surface-200 bg-white[&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-medium transition-colors hover:bg-surface-50">
                  <span className="text-surface-700">{criterion.replace('_', ' ')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-brand-600">{Number(score)}</span>
                    <span className="text-surface-400 group-open:rotate-180 transition-transform">▼</span>
                  </div>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-3 text-xs text-surface-600">
                  {/* @ts-ignore */}
                  {analysisData.perCriterionReasoning?.[criterion]}
                </div>
              </details>
            ))}
          </div>

          {analysisData.missingInformationFlags?.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="mb-2 text-sm font-semibold text-red-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> {t('reviewer.aiCard.missingData')}
              </p>
              <ul className="space-y-1.5 text-xs text-red-800">
                {analysisData.missingInformationFlags.map((flag, idx) => (
                  <li key={idx}>
                    <button onClick={() => scrollToAnchor(flag)} className="text-left hover:underline hover:text-red-600">
                      • {flag}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysisData.consistencyWarnings?.length > 0 && (
            <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
              <p className="mb-2 text-sm font-semibold text-orange-900 flex items-center gap-2">
                <Target className="h-4 w-4" /> {t('reviewer.aiCard.warnings')}
              </p>
              <ul className="space-y-1.5 text-xs text-orange-800">
                {analysisData.consistencyWarnings.map((warn, idx) => (
                  <li key={idx}>• {warn}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-xs text-brand-800/80">
            <CheckCircle2 className="mb-1 h-4 w-4 inline" /> {analysisData.reviewerSupportNotes}
          </div>
        </div>
      )}
    </div>
  );
}
