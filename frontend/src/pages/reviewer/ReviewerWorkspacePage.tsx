import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { reviewApi } from '@/api/review';
import { documentsApi } from '@/api/documents';
import { DocumentPreviewItem } from '@/components/review/DocumentPreviewItem';
import { AiAnalysisCard } from '@/components/review/AiAnalysisCard';
import { PageLoader, Spinner } from '@/components/ui';
import type { ReviewWorkspace, ReviewRecommendation } from '@/types';
import { ArrowLeft, Save, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { translateDict } from '@/utils/catalogLocale';

export function ReviewerWorkspacePage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [workspace, setWorkspace] = useState<ReviewWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingAi, setRefreshingAi] = useState(false);

  const [scores, setScores] = useState<Record<string, number>>({ ENT_SCORE: 0, GPA: 0, ACHIEVEMENTS: 0, MOTIVATION: 0, SOCIAL_STATUS: 0 });
  const [recommendation, setRecommendation] = useState<ReviewRecommendation>('REQUEST_DOCUMENTS');
  const [justification, setJustification] = useState('');
  const [aiOverrideNote, setAiOverrideNote] = useState('');
  const [saving, setSaving] = useState(false);

  const CRITERIA = [
    { code: 'ENT_SCORE', label: t('reviewer.workspace.criteriaEntScore'), max: 25 },
    { code: 'GPA', label: t('reviewer.workspace.criteriaGpa'), max: 15 },
    { code: 'ACHIEVEMENTS', label: t('reviewer.workspace.criteriaAchievements'), max: 20 },
    { code: 'MOTIVATION', label: t('reviewer.workspace.criteriaMotivation'), max: 25 },
    { code: 'SOCIAL_STATUS', label: t('reviewer.workspace.criteriaSocial'), max: 15 },
  ];

  useEffect(() => { loadWorkspace(); }, [id]);

  const loadWorkspace = async () => {
    if (!id) return;
    try {
      const { data } = await reviewApi.getWorkspace(id);
      setWorkspace(data);
      if (data.assessment) {
        const scMap: Record<string, number> = {};
        data.assessment.scores.forEach(s => scMap[s.criterionCode] = s.score);
        setScores({ ...scMap });
        setRecommendation(data.assessment.recommendation);
        setJustification(data.assessment.justification);
        setAiOverrideNote(data.assessment.aiOverrideNote || '');
      }
    } catch {
      toast.error(t('reviewer.workspace.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleScoreChange = (code: string, val: number) => {
    setScores(prev => ({ ...prev, [code]: val }));
  };

  const handleRefreshAi = async () => {
    if (!id || refreshingAi) return;
    setRefreshingAi(true);
    try {
      const { data } = await reviewApi.refreshAiAnalysis(id);
      setWorkspace(data);
      toast.success(t('reviewer.workspace.aiUpdated'));
    } catch {
      toast.error(t('reviewer.workspace.aiUpdateError'));
    } finally {
      setRefreshingAi(false);
    }
  };

  const handleVerifyDocument = async (docId: string, status: 'APPROVED' | 'REJECTED', comment?: string) => {
    if (!id) return;
    try {
      await documentsApi.verifyDocument(id, docId, { status, reviewComment: comment });
      toast.success(t('reviewer.workspace.docChecked'));
      loadWorkspace();
    } catch {
      toast.error(t('reviewer.workspace.docCheckError'));
    }
  };

  if (loading || !workspace) return <PageLoader />;

  const app = workspace.application;
  const aiData = workspace.aiAnalysis?.analysisData;
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);

  const delta = aiData ? Math.abs(totalScore - (aiData.score || 0)) : 0;
  const aiTier = aiData?.tier || 'MEDIUM';
  const isTierMismatch = (aiTier === 'STRONG' && recommendation === 'REJECT') || (aiTier === 'WEAK' && recommendation === 'APPROVE');
  const requiresOverride = delta > 20 || isTierMismatch;
  const canApprove = workspace.documentSummary.canApprove;

  const isFinalized = app.status === 'APPROVED' || app.status === 'REJECTED';

  const handleSaveAssessment = async () => {
    if (isFinalized) {
      toast.error(t('reviewer.workspace.alreadyFinalized'));
      return;
    }
    if (requiresOverride && (!aiOverrideNote.trim() || aiOverrideNote.trim().length < 20)) {
      toast.error(t('reviewer.workspace.overrideMin'));
      return;
    }
    if (!justification.trim() || justification.length < 20) {
      toast.error(t('reviewer.workspace.justificationMin'));
      return;
    }

    setSaving(true);
    try {
      await reviewApi.saveAssessment(app.id, {
        recommendation,
        justification,
        aiOverrideNote: requiresOverride ? aiOverrideNote : undefined,
        scores: Object.entries(scores).map(([code, score]) => ({ criterionCode: code, score: Math.round(score) }))
      });
      toast.success(t('reviewer.workspace.saved'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('reviewer.workspace.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-80">
      <Link to="/review" className="btn-ghost mb-4 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" /> {t('reviewer.workspace.backToQueue')}
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        <div className="lg:col-span-4 space-y-6">
          <div className="card bg-brand-50/30">
            <h2 className="font-display text-2xl text-surface-900">
              {t('reviewer.workspace.appLabel', { id: app.id.slice(0, 8) })}
            </h2>
          </div>

          <div id="data-personal" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">{t('reviewer.workspace.personalData')}</h3>
            <p className="text-sm"><b>{t('reviewer.workspace.region')}:</b> {app.personalData?.regionOfResidence ? translateDict('catalogDict.region', app.personalData.regionOfResidence) : t('reviewer.workspace.regionUnset')}</p>
            <p className="text-sm">
              <b>{t('reviewer.workspace.socialStatus')}:</b> {t(`socialStatus.${app.personalData?.socialStatus || 'NONE'}`)}
            </p>
          </div>

          <div id="data-education" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">{t('reviewer.workspace.education')}</h3>
            <p className="text-sm"><b>{t('reviewer.workspace.school')}:</b> {app.education?.schoolName}</p>
            <p className="text-sm"><b>{t('reviewer.workspace.gpa')}:</b> {app.education?.gpa}</p>
            <p className="text-sm"><b>{t('reviewer.workspace.ent')}:</b> {app.education?.entScore}/140</p>
          </div>

          <div id="data-achievements" className="card transition-all duration-500 overflow-hidden">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">{t('reviewer.workspace.achievements')}</h3>
            {app.achievements?.length ? app.achievements.map((ach, i) => (
              <div key={i} className="mb-2 pb-2 border-b border-surface-100 last:border-0 text-sm break-words">
                <b>{ach.title}</b> ({ach.year})<br />
                <span className="text-surface-500">{ach.description}</span>
              </div>
            )) : <p className="text-sm text-surface-400">{t('reviewer.workspace.noAchievements')}</p>}
          </div>

          <div id="data-narrative" className="card transition-all duration-500 overflow-hidden">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">{t('reviewer.workspace.narrative')}</h3>
            <div className="space-y-3">
              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  {t('reviewer.workspace.candidateEssay')}
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {app.essay?.trim() || <span className="text-surface-400 italic">{t('reviewer.workspace.essayEmpty')}</span>}
                </div>
              </details>

              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  {t('reviewer.workspace.motivation')}
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {app.motivationLetter?.trim() || <span className="text-surface-400 italic">{t('reviewer.workspace.motivationEmpty')}</span>}
                </div>
              </details>

            </div>
          </div>
        </div>

        <div id="data-documents" className="lg:col-span-4 space-y-6">
          {workspace.documents.map(doc => (
            <DocumentPreviewItem
              key={doc.id}
              doc={doc}
              applicationId={app.id}
              onApprove={(docId) => handleVerifyDocument(docId, 'APPROVED')}
              onReject={(docId, comment) => handleVerifyDocument(docId, 'REJECTED', comment)}
            />
          ))}
          {workspace.documents.length === 0 && <p className="text-sm text-surface-500">{t('reviewer.workspace.noDocuments')}</p>}
        </div>

        <div className="lg:col-span-4">
          <AiAnalysisCard
            aiAnalysis={workspace.aiAnalysis}
            onRefresh={handleRefreshAi}
            refreshing={refreshingAi}
          />
        </div>

      </div>

      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-surface-200 bg-white/95 backdrop-blur-md shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)] p-4 lg:px-8 max-h-[40vh] overflow-y-auto">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-8 items-start">

          <div className="flex-1 w-full grid grid-cols-2 md:grid-cols-3 gap-4">
            {CRITERIA.map(c => (
              <div key={c.code} className="bg-surface-50 p-2 rounded-lg border">
                <div className="flex justify-between text-xs mb-1 font-semibold text-surface-700">
                  <span>{c.label}</span>
                  <span>{scores[c.code] || 0} / {c.max}</span>
                </div>
                <input type="range" min="0" max={c.max} value={scores[c.code] || 0} onChange={e => handleScoreChange(c.code, Number(e.target.value))} className="w-full accent-brand-600" />
              </div>
            ))}
            <div className="bg-brand-50 p-2 rounded-lg border border-brand-200 flex flex-col justify-center items-center">
              <span className="text-xs font-semibold text-brand-800 text-center">{t('reviewer.workspace.total')}</span>
              <span className={`text-3xl font-display ${delta > 20 ? 'text-red-600' : 'text-brand-600'}`}>{totalScore}</span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-3">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="radio" checked={recommendation === 'APPROVE'} disabled={!canApprove} onChange={() => setRecommendation('APPROVE')} className="text-emerald-600 focus:ring-emerald-500 w-4 h-4" />
                {t('reviewer.workspace.approve')} {!canApprove && <span className="text-xs text-red-500">{t('reviewer.workspace.docsNotVerified')}</span>}
              </label>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="radio" checked={recommendation === 'REQUEST_DOCUMENTS'} onChange={() => setRecommendation('REQUEST_DOCUMENTS')} className="text-amber-600 focus:ring-amber-500 w-4 h-4" />
                {t('reviewer.workspace.requestDocs')}
              </label>
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input type="radio" checked={recommendation === 'REJECT'} onChange={() => setRecommendation('REJECT')} className="text-red-600 focus:ring-red-500 w-4 h-4" />
                {t('reviewer.workspace.reject')}
              </label>
            </div>

            <textarea value={justification} onChange={e => setJustification(e.target.value)} placeholder={t('reviewer.workspace.justificationPlaceholder')} className="input-field text-sm min-h-[60px]" />

            {requiresOverride && (
              <div className="animate-fade-in bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div className="w-full">
                  <p className="text-xs font-semibold text-red-800 mb-1">{t('reviewer.workspace.overrideWarning')}</p>
                  <textarea value={aiOverrideNote} onChange={e => setAiOverrideNote(e.target.value)} placeholder={t('reviewer.workspace.overrideExplain')} className="input-field text-sm min-h-[40px] border-red-300 focus:ring-red-200" required />
                </div>
              </div>
            )}
          </div>

          <div className="w-full lg:w-48 flex flex-col justify-end h-full">
            {isFinalized && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2">
                {t('reviewer.workspace.finalizedNote')}
              </p>
            )}
            <button onClick={handleSaveAssessment} disabled={saving || isFinalized} className="btn-primary w-full shadow-xl py-4 disabled:opacity-50">
              {saving ? <Spinner /> : <><Save className="h-5 w-5" /> {t('reviewer.workspace.save')}</>}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
