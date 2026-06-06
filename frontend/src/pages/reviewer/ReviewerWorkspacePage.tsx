import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reviewApi } from '@/api/review';
import { documentsApi } from '@/api/documents';
import { AiAnalysisCard } from '@/components/review/AiAnalysisCard';
import { PageLoader, Spinner } from '@/components/ui';
import type { ReviewWorkspace, ReviewRecommendation } from '@/types';
import { DOCUMENT_TYPE_LABELS, DOCUMENT_VERIFICATION_COLORS, DOCUMENT_VERIFICATION_LABELS, SOCIAL_STATUS_LABELS } from '@/utils/helpers';
import { ArrowLeft, Save, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const CRITERIA =[
  { code: 'ENT_SCORE', label: 'Балл ЕНТ', max: 25 },
  { code: 'GPA', label: 'GPA', max: 15 },
  { code: 'ACHIEVEMENTS', label: 'Достижения', max: 20 },
  { code: 'MOTIVATION', label: 'Мотивация', max: 25 },
  { code: 'SOCIAL_STATUS', label: 'Соц. статус', max: 15 },
];

export function ReviewerWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [workspace, setWorkspace] = useState<ReviewWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingAi, setRefreshingAi] = useState(false);

  const [scores, setScores] = useState<Record<string, number>>({ ENT_SCORE: 0, GPA: 0, ACHIEVEMENTS: 0, MOTIVATION: 0, SOCIAL_STATUS: 0 });
  const [recommendation, setRecommendation] = useState<ReviewRecommendation>('REQUEST_DOCUMENTS');
  const [justification, setJustification] = useState('');
  const[aiOverrideNote, setAiOverrideNote] = useState('');
  const [saving, setSaving] = useState(false);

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
      toast.error('Ошибка загрузки Workspace');
    } finally {
      setLoading(false);
    }
  };

  const handleScoreChange = (code: string, val: number) => {
    setScores(prev => ({ ...prev,[code]: val }));
  };

  const handleRefreshAi = async () => {
    if (!id || refreshingAi) return;
    setRefreshingAi(true);
    try {
      const { data } = await reviewApi.refreshAiAnalysis(id);
      setWorkspace(data);
      toast.success('AI-анализ обновлён');
    } catch {
      toast.error('Не удалось обновить AI-анализ');
    } finally {
      setRefreshingAi(false);
    }
  };

  const handleVerifyDocument = async (docId: string, status: 'APPROVED' | 'REJECTED', comment?: string) => {
    if (!id) return;
    try {
      await documentsApi.verifyDocument(id, docId, { status, reviewComment: comment });
      toast.success('Документ проверен');
      loadWorkspace();
    } catch {
      toast.error('Ошибка проверки документа');
    }
  };

  if (loading || !workspace) return <PageLoader />;
  
  const app = workspace.application;
  const aiData = workspace.aiAnalysis?.analysisData;
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  
  // Логика Override
  const delta = aiData ? Math.abs(totalScore - (aiData.score || 0)) : 0;
  const aiTier = aiData?.tier || 'MEDIUM';
  const isTierMismatch = (aiTier === 'STRONG' && recommendation === 'REJECT') || (aiTier === 'WEAK' && recommendation === 'APPROVE');
  const requiresOverride = delta > 20 || isTierMismatch;
  const canApprove = workspace.documentSummary.canApprove;

  const isFinalized = app.status === 'APPROVED' || app.status === 'REJECTED';

  const handleSaveAssessment = async () => {
    if (isFinalized) {
      toast.error('Заявка уже финализирована — оценку нельзя изменить');
      return;
    }
    if (requiresOverride && (!aiOverrideNote.trim() || aiOverrideNote.trim().length < 20)) {
      toast.error('Объясните причину расхождения с ИИ (минимум 20 символов)');
      return;
    }
    if (!justification.trim() || justification.length < 20) {
      toast.error('Justification обязателен (минимум 20 символов)');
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
      toast.success('Review успешно сохранен!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-80">
      <Link to="/review" className="btn-ghost mb-4 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" /> Назад к очереди
      </Link>
      
      {/* 3 Колонки */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* КОЛОНКА 1: DATA (Анкета) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="card bg-brand-50/30">
            <h2 className="font-display text-2xl text-surface-900">Заявка #{app.id.slice(0, 8)}</h2>
          </div>

          <div id="data-personal" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">Личные данные</h3>
            <p className="text-sm"><b>Регион:</b> {app.personalData?.regionOfResidence || 'Не указан'}</p>
            <p className="text-sm">
              <b>Соц. статус:</b> {SOCIAL_STATUS_LABELS[app.personalData?.socialStatus || 'NONE'] || 'Нет (на общих основаниях)'}
            </p>
          </div>

          <div id="data-education" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">Образование</h3>
            <p className="text-sm"><b>Школа:</b> {app.education?.schoolName}</p>
            <p className="text-sm"><b>GPA:</b> {app.education?.gpa}</p>
            <p className="text-sm"><b>ЕНТ:</b> {app.education?.entScore}/140</p>
          </div>

          <div id="data-achievements" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">Достижения</h3>
            {app.achievements?.length ? app.achievements.map((ach, i) => (
              <div key={i} className="mb-2 pb-2 border-b border-surface-100 last:border-0 text-sm">
                <b>{ach.title}</b> ({ach.year})<br/>
                <span className="text-surface-500">{ach.description}</span>
              </div>
            )) : <p className="text-sm text-surface-400">Нет достижений</p>}
          </div>

          <div id="data-narrative" className="card transition-all duration-500">
            <h3 className="font-semibold text-surface-800 mb-3 uppercase tracking-wider text-xs">Эссе и мотивация</h3>
            <div className="space-y-3">
                //
              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  Эссе кандидата
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap leading-relaxed">
                  {app.essay?.trim() || <span className="text-surface-400 italic">Эссе не добавлено</span>}
                </div>
              </details>

              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  Мотивационное письмо
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap leading-relaxed">
                  {app.motivationLetter?.trim() || <span className="text-surface-400 italic">Мотивационное письмо не добавлено</span>}
                </div>
              </details>
              
            </div>
          </div>
        </div>

        {/* КОЛОНКА 2: DOCUMENTS (Файлы) */}
        <div id="data-documents" className="lg:col-span-4 space-y-6">
          {workspace.documents.map(doc => (
            <div key={doc.id} className="card border-brand-100">
              <p className="font-medium text-sm mb-1">{DOCUMENT_TYPE_LABELS[doc.type]}</p>
              <div className="bg-surface-100 rounded-lg h-64 mb-3 flex items-center justify-center overflow-hidden border">
                {doc.url.toLowerCase().endsWith('.pdf') ? (
                  <iframe src={doc.url} className="w-full h-full" />
                ) : (
                  <img src={doc.url} alt="document" className="object-cover max-h-full" />
                )}
              </div>
              
              <div className="flex gap-2">
                <button onClick={() => handleVerifyDocument(doc.id, 'APPROVED')} className="btn-primary py-2 px-3 text-xs flex-1 bg-emerald-600 hover:bg-emerald-700">Одобрить</button>
                <button onClick={() => {
                  const c = prompt('Причина отклонения документа?');
                  if (c) handleVerifyDocument(doc.id, 'REJECTED', c);
                }} className="btn-danger py-2 px-3 text-xs flex-1">Отклонить</button>
              </div>
              <p className="text-xs text-center mt-2 font-medium">Статус: <span className={DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']}>{DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}</span></p>
            </div>
          ))}
          {workspace.documents.length === 0 && <p className="text-sm text-surface-500">Нет загруженных документов.</p>}
        </div>

        {/* КОЛОНКА 3: AI ASSISTANT */}
        <div className="lg:col-span-4">
          <AiAnalysisCard
            aiAnalysis={workspace.aiAnalysis}
            onRefresh={handleRefreshAi}
            refreshing={refreshingAi}
          />
        </div>

      </div>

      {/* DECISION FORM (Sticky Bottom) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-surface-200 bg-white/95 backdrop-blur-md shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.1)] p-4 lg:px-8 max-h-[40vh] overflow-y-auto">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-8 items-start">
          
          {/* Sliders */}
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
              <span className="text-xs font-semibold text-brand-800 text-center">TOTAL REVIEWER SCORE</span>
              <span className={`text-3xl font-display ${delta > 20 ? 'text-red-600' : 'text-brand-600'}`}>{totalScore}</span>
            </div>
          </div>

          {/* Form fields */}
          <div className="flex-1 w-full space-y-3">
             <div className="flex flex-wrap gap-4">
               <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                 <input type="radio" checked={recommendation === 'APPROVE'} disabled={!canApprove} onChange={() => setRecommendation('APPROVE')} className="text-emerald-600 focus:ring-emerald-500 w-4 h-4" />
                 Одобрить {!canApprove && <span className="text-xs text-red-500">(Доки не проверены)</span>}
               </label>
               <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                 <input type="radio" checked={recommendation === 'REQUEST_DOCUMENTS'} onChange={() => setRecommendation('REQUEST_DOCUMENTS')} className="text-amber-600 focus:ring-amber-500 w-4 h-4" />
                 Запросить документы
               </label>
               <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                 <input type="radio" checked={recommendation === 'REJECT'} onChange={() => setRecommendation('REJECT')} className="text-red-600 focus:ring-red-500 w-4 h-4" />
                 Отклонить
               </label>
             </div>

             <textarea value={justification} onChange={e => setJustification(e.target.value)} placeholder="Общее обоснование оценки (минимум 20 символов)..." className="input-field text-sm min-h-[60px]" />
             
             {requiresOverride && (
               <div className="animate-fade-in bg-red-50 border border-red-200 p-3 rounded-lg flex items-start gap-3">
                 <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                 <div className="w-full">
                   <p className="text-xs font-semibold text-red-800 mb-1">AI Override Warning (Разница с ИИ &gt; 20 или другой Tier)</p>
                   <textarea value={aiOverrideNote} onChange={e => setAiOverrideNote(e.target.value)} placeholder="Объясните расхождение вашей оценки и ИИ..." className="input-field text-sm min-h-[40px] border-red-300 focus:ring-red-200" required />
                 </div>
               </div>
             )}
          </div>

          <div className="w-full lg:w-48 flex flex-col justify-end h-full">
            {isFinalized && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2">
                Заявка финализирована — изменение оценки невозможно.
              </p>
            )}
            <button onClick={handleSaveAssessment} disabled={saving || isFinalized} className="btn-primary w-full shadow-xl py-4 disabled:opacity-50">
              {saving ? <Spinner /> : <><Save className="h-5 w-5" /> Сохранить</>}
            </button>
          </div>
          
        </div>
      </div>
    </div>
  );
}