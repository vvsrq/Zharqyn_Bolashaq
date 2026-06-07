import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { reviewApi } from '@/api/review';
import { catalogApi } from '@/api/catalog';
import { Spinner, EmptyState } from '@/components/ui';
import type { ReviewApplicationListItem } from '@/types';
import { AI_TIER_COLORS, maskName } from '@/utils/helpers';
import { translateDict } from '@/utils/catalogLocale';
import { PlayCircle, Eye, FileSearch } from 'lucide-react';
import toast from 'react-hot-toast';

export function ReviewerAssignmentsPage() {
  const { t } = useTranslation();
  const [assignments, setAssignments] = useState<ReviewApplicationListItem[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [takingNext, setTakingNext] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const regionFilter = searchParams.get('region') || '';
  const aiTierFilter = searchParams.get('aiTier') || '';

  useEffect(() => {
    loadAssignments();
    catalogApi.getRegions().then((r) => setRegions(r.data)).catch(() => {});
  }, []);

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const { data } = await reviewApi.getMyAssignments();
      setAssignments(data);
    } catch {
      toast.error(t('reviewer.queue.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleTakeNext = async () => {
    setTakingNext(true);
    try {
      const { data } = await reviewApi.takeNext({ region: regionFilter, aiTier: aiTierFilter });
      window.location.href = `/review/applications/${data.application.id}`;
    } catch {
      toast.error(t('reviewer.queue.noQueue'));
      setTakingNext(false);
    }
  };

  const filtered = assignments.filter(a => {
    if (regionFilter && a.region !== regionFilter) return false;
    if (aiTierFilter && a.aiTier !== aiTierFilter) return false;
    return true;
  });

  return (
    <div>
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-surface-900">{t('reviewer.queue.title')}</h1>
          <p className="mt-1 text-surface-500">{t('reviewer.queue.subtitle')}</p>
        </div>
        <div className="flex gap-3">
          <select
            value={regionFilter}
            onChange={e => setSearchParams(p => { p.set('region', e.target.value); return p; })}
            className="input-field w-auto min-w-[160px]"
          >
            <option value="">{t('reviewer.queue.allRegions')}</option>
            {regions.map((r) => (
              <option key={r} value={r}>{translateDict('catalogDict.region', r)}</option>
            ))}
          </select>

          <select
            value={aiTierFilter}
            onChange={e => setSearchParams(p => { p.set('aiTier', e.target.value); return p; })}
            className="input-field w-32"
          >
            <option value="">{t('reviewer.queue.allTiers')}</option>
            <option value="STRONG">STRONG</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="WEAK">WEAK</option>
          </select>

          <button onClick={handleTakeNext} disabled={takingNext} className="btn-primary shadow-lg shadow-brand-600/30 whitespace-nowrap">
            {takingNext ? <Spinner /> : <><PlayCircle className="h-5 w-5" /> {t('reviewer.queue.takeNext')}</>}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center"><Spinner className="mx-auto h-10 w-10 text-brand-600" /></div>
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={<FileSearch className="h-12 w-12" />}
          title={t('reviewer.queue.emptyTitle')}
          description={t('reviewer.queue.emptyDesc')}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-200 bg-white shadow-sm">
          <table className="w-full text-sm text-left">
            <thead className="bg-surface-50 border-b border-surface-200">
              <tr>
                <th className="px-5 py-4 font-semibold text-surface-600">{t('reviewer.queue.colCandidate')}</th>
                <th className="px-5 py-4 font-semibold text-surface-600">{t('reviewer.queue.colRegion')}</th>
                <th className="px-5 py-4 font-semibold text-surface-600">{t('reviewer.queue.colGpaEnt')}</th>
                <th className="px-5 py-4 font-semibold text-surface-600">{t('reviewer.queue.colAi')}</th>
                <th className="px-5 py-4 font-semibold text-surface-600">{t('reviewer.queue.colDocs')}</th>
                <th className="px-5 py-4 text-right font-semibold text-surface-600">{t('reviewer.queue.colAction')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(app => (
                <tr key={app.applicationId} className="border-b border-surface-100 hover:bg-surface-50">
                  <td className="px-5 py-4 font-medium text-surface-800">{maskName(app.applicantName)}</td>
                  <td className="px-5 py-4 text-surface-600">{app.region ? translateDict('catalogDict.region', app.region) : '—'}</td>
                  <td className="px-5 py-4 font-mono">{app.gpa || 0} / {app.entScore || 0}</td>
                  <td className="px-5 py-4">
                    {app.aiTier ? (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold border ${AI_TIER_COLORS[app.aiTier]}`}>
                        {app.aiTier} {app.aiScore}
                      </span>
                    ) : <span className="text-surface-400 text-xs">{t('reviewer.queue.noAiData')}</span>}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-surface-700">{app.approvedDocsCount || 0}/{app.totalDocsCount || 0} ✓</span>
                      {app.hasRejectedDocs && <div className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" title={t('reviewer.queue.rejectedDocsTitle')} />}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link to={`/review/applications/${app.applicationId}`} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-brand-600 bg-brand-50 hover:bg-brand-100 transition-colors">
                      <Eye className="h-3.5 w-3.5" /> {t('reviewer.queue.open')}
                    </Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-surface-500">{t('reviewer.queue.noFilteredResults')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
