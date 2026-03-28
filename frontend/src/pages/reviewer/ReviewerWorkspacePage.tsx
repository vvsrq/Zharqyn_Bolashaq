import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { reviewApi } from '@/api/review';
import { documentsApi } from '@/api/documents';
import { AiAnalysisCard } from '@/components/review/AiAnalysisCard';
import { PageLoader, Spinner, StatusBadge } from '@/components/ui';
import type {
  ApplicationDocument,
  ApplicationStatus,
  DocumentVerificationStatus,
  ReviewRecommendation,
  ReviewScoreDetail,
  ReviewWorkspace,
} from '@/types';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_LEVEL_LABELS,
  ACHIEVEMENT_RESULT_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_VERIFICATION_COLORS,
  DOCUMENT_VERIFICATION_LABELS,
  REVIEW_RECOMMENDATION_COLORS,
  REVIEW_RECOMMENDATION_LABELS,
  STATUS_LABELS,
  downloadBlob,
  formatDateTime,
} from '@/utils/helpers';
import { ArrowLeft, Download, Save } from 'lucide-react';
import toast from 'react-hot-toast';

const DEFAULT_CRITERIA = [
  { criterionCode: 'ACADEMIC_MERIT', label: 'Академические показатели' },
  { criterionCode: 'ACHIEVEMENTS', label: 'Достижения и активность' },
  { criterionCode: 'MOTIVATION', label: 'Мотивация и цели' },
  { criterionCode: 'DOCUMENT_COMPLETENESS', label: 'Полнота и качество документов' },
];

type CriterionDraft = {
  criterionCode: string;
  label: string;
  score: number;
  note: string;
};

type DocumentDraft = {
  status: DocumentVerificationStatus;
  reviewComment: string;
};

function buildCriterionDrafts(existingScores?: ReviewScoreDetail[] | null): CriterionDraft[] {
  const existingMap = new Map((existingScores || []).map((item) => [item.criterionCode, item]));
  const drafts = DEFAULT_CRITERIA.map((criterion) => {
    const existing = existingMap.get(criterion.criterionCode);
    return {
      criterionCode: criterion.criterionCode,
      label: criterion.label,
      score: existing?.score ?? 0,
      note: existing?.note ?? '',
    };
  });

  for (const score of existingScores || []) {
    if (!DEFAULT_CRITERIA.find((criterion) => criterion.criterionCode === score.criterionCode)) {
      drafts.push({
        criterionCode: score.criterionCode,
        label: score.criterionCode,
        score: score.score,
        note: score.note ?? '',
      });
    }
  }

  return drafts;
}

export function ReviewerWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [workspace, setWorkspace] = useState<ReviewWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingAssessment, setSavingAssessment] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);
  const [verifyingDocumentId, setVerifyingDocumentId] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<ReviewRecommendation>('REQUEST_DOCUMENTS');
  const [justification, setJustification] = useState('');
  const [aiOverrideNote, setAiOverrideNote] = useState('');
  const [decisionStatus, setDecisionStatus] = useState<ApplicationStatus>('WAITING_DOCUMENTS');
  const [decisionComment, setDecisionComment] = useState('');
  const [scores, setScores] = useState<CriterionDraft[]>(buildCriterionDrafts());
  const [documentDrafts, setDocumentDrafts] = useState<Record<string, DocumentDraft>>({});

  useEffect(() => {
    if (!id) {
      return;
    }

    void loadWorkspace(id);
  }, [id]);

  const application = workspace?.application;
  const documents = workspace?.documents || [];

  const generalDocuments = useMemo(
    () => documents.filter((doc) => !doc.achievementId),
    [documents]
  );

  const getAchievementDocuments = (achievementId?: string) =>
    achievementId ? documents.filter((doc) => doc.achievementId === achievementId) : [];

  const syncLocalState = (data: ReviewWorkspace) => {
    setRecommendation(
      data.assessment?.recommendation ??
        (data.documentSummary.canApprove ? 'APPROVE' : 'REQUEST_DOCUMENTS')
    );
    setJustification(data.assessment?.justification ?? '');
    setAiOverrideNote(data.assessment?.aiOverrideNote ?? '');
    setDecisionStatus(
      data.assessment?.finalStatus ??
        (data.documentSummary.canApprove ? 'APPROVED' : 'WAITING_DOCUMENTS')
    );
    setDecisionComment(data.assessment?.finalComment ?? '');
    setScores(buildCriterionDrafts(data.assessment?.scores));
    setDocumentDrafts(
      Object.fromEntries(
        data.documents.map((doc) => [
          doc.id,
          {
            status: doc.verificationStatus || 'PENDING',
            reviewComment: doc.reviewComment || '',
          },
        ])
      )
    );
  };

  const loadWorkspace = async (applicationId: string) => {
    setLoading(true);
    try {
      const { data } = await reviewApi.getWorkspace(applicationId);
      setWorkspace(data);
      syncLocalState(data);
    } catch {
      toast.error('Не удалось загрузить review workspace');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (doc: ApplicationDocument) => {
    if (!application) {
      return;
    }

    try {
      if (/^https?:\/\//i.test(doc.url)) {
        window.open(doc.url, '_blank', 'noopener,noreferrer');
        return;
      }

      const { data } = await documentsApi.downloadDocument(application.id, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error('Не удалось скачать документ');
    }
  };

  const handleDocumentDraftChange = (
    documentId: string,
    patch: Partial<DocumentDraft>
  ) => {
    setDocumentDrafts((prev) => ({
      ...prev,
      [documentId]: {
        ...(prev[documentId] || { status: 'PENDING', reviewComment: '' }),
        ...patch,
      },
    }));
  };

  const handleVerifyDocument = async (documentId: string) => {
    if (!application) {
      return;
    }

    const draft = documentDrafts[documentId];
    if (!draft) {
      return;
    }

    if (draft.status === 'REJECTED' && !draft.reviewComment.trim()) {
      toast.error('Для отклонения документа добавь комментарий');
      return;
    }

    setVerifyingDocumentId(documentId);
    try {
      await documentsApi.verifyDocument(application.id, documentId, {
        status: draft.status,
        reviewComment: draft.reviewComment.trim() || undefined,
      });
      toast.success('Статус документа обновлён');
      await loadWorkspace(application.id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось обновить документ');
    } finally {
      setVerifyingDocumentId(null);
    }
  };

  const handleScoreChange = (index: number, patch: Partial<CriterionDraft>) => {
    setScores((prev) =>
      prev.map((item, currentIndex) => (currentIndex === index ? { ...item, ...patch } : item))
    );
  };

  const handleSaveAssessment = async () => {
    if (!application) {
      return;
    }

    if (!justification.trim()) {
      toast.error('Добавь justification для review');
      return;
    }

    setSavingAssessment(true);
    try {
      await reviewApi.saveAssessment(application.id, {
        recommendation,
        justification: justification.trim(),
        aiOverrideNote: aiOverrideNote.trim() || undefined,
        scores: scores.map((item) => ({
          criterionCode: item.criterionCode,
          score: item.score,
          note: item.note.trim() || undefined,
        })),
      });
      toast.success('Assessment сохранён');
      await loadWorkspace(application.id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось сохранить assessment');
    } finally {
      setSavingAssessment(false);
    }
  };

  const handleFinalizeDecision = async () => {
    if (!application || !workspace) {
      return;
    }

    if (decisionStatus === 'APPROVED' && !workspace.documentSummary.canApprove) {
      toast.error('Нельзя одобрить заявку, пока не подтверждены все документы');
      return;
    }

    if (decisionStatus === 'WAITING_DOCUMENTS' && !workspace.documentSummary.shouldRequestDocuments) {
      toast.error('WAITING_DOCUMENTS уместен только когда документы ещё не подтверждены');
      return;
    }

    setSavingDecision(true);
    try {
      await reviewApi.finalizeDecision(application.id, {
        status: decisionStatus,
        comment: decisionComment.trim() || undefined,
      });
      toast.success('Финальное решение сохранено');
      await loadWorkspace(application.id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось сохранить решение');
    } finally {
      setSavingDecision(false);
    }
  };

  if (loading || !workspace || !application) {
    return <PageLoader />;
  }

  const pd = application.personalData;
  const ed = application.education;

  const renderDocumentCard = (doc: ApplicationDocument) => {
    const draft = documentDrafts[doc.id] || {
      status: doc.verificationStatus || 'PENDING',
      reviewComment: doc.reviewComment || '',
    };

    return (
      <div key={doc.id} className="rounded-xl border border-surface-200 bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-surface-800">{doc.fileName}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                }`}
              >
                {DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}
              </span>
            </div>
            <p className="mt-1 text-xs text-surface-500">
              {DOCUMENT_TYPE_LABELS[doc.type]} • Загружен {formatDateTime(doc.uploadedAt)}
            </p>
            {doc.reviewComment && (
              <p className="mt-2 text-xs text-red-600">Текущий комментарий: {doc.reviewComment}</p>
            )}
          </div>
          <button
            onClick={() => void handleDownload(doc)}
            className="rounded-lg p-2 text-brand-600 transition-colors hover:bg-brand-50"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-[180px_minmax(0,1fr)_auto]">
          <select
            value={draft.status}
            onChange={(e) =>
              handleDocumentDraftChange(doc.id, {
                status: e.target.value as DocumentVerificationStatus,
              })
            }
            className="input-field"
          >
            <option value="PENDING">На проверке</option>
            <option value="APPROVED">Подтвердить</option>
            <option value="REJECTED">Отклонить</option>
          </select>
          <textarea
            value={draft.reviewComment}
            onChange={(e) =>
              handleDocumentDraftChange(doc.id, {
                reviewComment: e.target.value,
              })
            }
            className="input-field min-h-[92px] resize-y"
            placeholder="Комментарий reviewer. Для отклонения обязателен."
          />
          <button
            onClick={() => void handleVerifyDocument(doc.id)}
            disabled={verifyingDocumentId === doc.id}
            className="btn-primary h-fit"
          >
            {verifyingDocumentId === doc.id ? <Spinner /> : 'Сохранить'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      <Link to="/review" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        Назад к reviewer dashboard
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            {application.applicantName || `Заявка #${application.id.slice(0, 8)}`}
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            {application.userEmail} • ИИН: <span className="font-mono">{application.iin}</span>
          </p>
          <p className="mt-1 text-sm text-surface-500">
            Назначено: {workspace.assignment?.reviewerEmail || '—'} • Отправлена:{' '}
            {formatDateTime(application.submittedAt)}
          </p>
        </div>
        <StatusBadge status={application.status} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(340px,1fr)]">
        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Личные данные</h3>
            {pd ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">ФИО</dt><dd className="font-medium">{pd.firstName} {pd.lastName} {pd.patronymic}</dd></div>
                <div><dt className="text-surface-500">ИИН</dt><dd className="font-mono font-medium">{application.iin}</dd></div>
                <div><dt className="text-surface-500">Дата рождения</dt><dd>{pd.birthDate}</dd></div>
                <div><dt className="text-surface-500">Пол</dt><dd>{pd.gender}</dd></div>
                <div><dt className="text-surface-500">Телефон</dt><dd>{pd.phone}</dd></div>
                <div><dt className="text-surface-500">Гражданство</dt><dd>{pd.nationality}</dd></div>
                <div><dt className="text-surface-500">Город</dt><dd>{pd.city}</dd></div>
                <div><dt className="text-surface-500">Адрес</dt><dd>{pd.address}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">Личные данные отсутствуют</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Образование</h3>
            {ed ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">Школа</dt><dd className="font-medium">{ed.schoolName}</dd></div>
                <div><dt className="text-surface-500">Год выпуска</dt><dd>{ed.graduationYear}</dd></div>
                <div><dt className="text-surface-500">GPA</dt><dd>{ed.gpa}/5</dd></div>
                <div><dt className="text-surface-500">ЕНТ</dt><dd className="font-semibold text-brand-600">{ed.entScore}/140</dd></div>
                <div><dt className="text-surface-500">Сертификат ЕНТ</dt><dd className="font-mono">{ed.entCertificateNum}</dd></div>
                <div><dt className="text-surface-500">Профиль</dt><dd>{ed.entProfile}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">Данные об образовании отсутствуют</p>
            )}
          </div>

          {application.preferences && application.preferences.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">Выбранные программы</h3>
              <div className="space-y-3">
                {application.preferences.map((preference) => (
                  <div key={preference.priority} className="rounded-xl bg-surface-50 p-4 text-sm">
                    <span className="mr-3 font-bold text-brand-600">#{preference.priority}</span>
                    Программа: <span className="font-mono">{preference.programId.slice(0, 12)}...</span> • ВУЗ:{' '}
                    <span className="font-mono">{preference.universityId.slice(0, 12)}...</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Достижения</h3>
            {application.achievements && application.achievements.length > 0 ? (
              <div className="space-y-4">
                {application.achievements.map((achievement, index) => (
                  <div
                    key={achievement.id || `${achievement.title}-${index}`}
                    className="rounded-xl bg-surface-50 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                        {ACHIEVEMENT_CATEGORY_LABELS[achievement.category]}
                      </span>
                      <span className="font-medium text-surface-800">{achievement.title}</span>
                      <span className="text-sm text-surface-400">•</span>
                      <span className="text-sm text-surface-500">{achievement.year}</span>
                    </div>
                    {(achievement.achievementLevel || achievement.result || achievement.subjectArea) && (
                      <p className="mt-2 text-sm text-surface-500">
                        {achievement.achievementLevel
                          ? ACHIEVEMENT_LEVEL_LABELS[achievement.achievementLevel]
                          : 'Уровень не указан'}
                        {achievement.result ? ` • ${ACHIEVEMENT_RESULT_LABELS[achievement.result]}` : ''}
                        {achievement.subjectArea ? ` • ${achievement.subjectArea}` : ''}
                      </p>
                    )}
                    {achievement.description && (
                      <p className="mt-2 text-sm text-surface-600">{achievement.description}</p>
                    )}

                    {getAchievementDocuments(achievement.id).length > 0 && (
                      <div className="mt-4 space-y-3 border-t border-surface-200 pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-surface-500">
                          Подтверждающие документы
                        </p>
                        {getAchievementDocuments(achievement.id).map(renderDocumentCard)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-surface-400">Достижения не заполнены</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Эссе и мотивационное письмо</h3>
            <div className="space-y-4">
              <div className="rounded-xl bg-surface-50 p-4">
                <p className="mb-2 text-sm font-semibold text-surface-700">Эссе</p>
                <p className="whitespace-pre-wrap text-sm text-surface-600">
                  {application.essay?.trim() || 'Эссе пока не добавлено'}
                </p>
              </div>
              <div className="rounded-xl bg-surface-50 p-4">
                <p className="mb-2 text-sm font-semibold text-surface-700">Мотивационное письмо</p>
                <p className="whitespace-pre-wrap text-sm text-surface-600">
                  {application.motivationLetter?.trim() || 'Мотивационное письмо пока не добавлено'}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Основные документы</h3>
            {generalDocuments.length > 0 ? (
              <div className="space-y-3">{generalDocuments.map(renderDocumentCard)}</div>
            ) : (
              <p className="text-sm text-surface-400">Основные документы пока не загружены</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Сводка по документам</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <div className="rounded-xl bg-surface-50 p-4 text-sm">
                <p className="text-surface-500">Всего документов</p>
                <p className="mt-1 text-2xl font-semibold text-surface-900">
                  {workspace.documentSummary.totalDocuments}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-4 text-sm">
                <p className="text-emerald-700">Подтверждены</p>
                <p className="mt-1 text-2xl font-semibold text-emerald-900">
                  {workspace.documentSummary.approvedDocuments}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-4 text-sm">
                <p className="text-amber-700">На проверке</p>
                <p className="mt-1 text-2xl font-semibold text-amber-900">
                  {workspace.documentSummary.pendingDocuments}
                </p>
              </div>
              <div className="rounded-xl bg-red-50 p-4 text-sm">
                <p className="text-red-700">Отклонены</p>
                <p className="mt-1 text-2xl font-semibold text-red-900">
                  {workspace.documentSummary.rejectedDocuments}
                </p>
              </div>
            </div>
          </div>

          <AiAnalysisCard aiAnalysis={workspace.aiAnalysis} />

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Assessment</h3>

            <div className="mb-4">
              <label className="mb-2 block text-sm font-medium text-surface-700">Recommendation</label>
              <select
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value as ReviewRecommendation)}
                className="input-field"
              >
                {(['APPROVE', 'REQUEST_DOCUMENTS', 'REJECT'] as ReviewRecommendation[]).map((value) => (
                  <option key={value} value={value}>
                    {REVIEW_RECOMMENDATION_LABELS[value]}
                  </option>
                ))}
              </select>
              <div className="mt-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    REVIEW_RECOMMENDATION_COLORS[recommendation]
                  }`}
                >
                  {REVIEW_RECOMMENDATION_LABELS[recommendation]}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {scores.map((item, index) => (
                <div key={item.criterionCode} className="rounded-xl border border-surface-200 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-surface-800">{item.label}</p>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={item.score}
                      onChange={(e) =>
                        handleScoreChange(index, {
                          score: Number(e.target.value),
                        })
                      }
                      className="input-field w-24"
                    />
                  </div>
                  <textarea
                    value={item.note}
                    onChange={(e) => handleScoreChange(index, { note: e.target.value })}
                    className="input-field min-h-[92px] resize-y"
                    placeholder="Комментарий по критерию"
                  />
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-3">
              <textarea
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                className="input-field min-h-[120px] resize-y"
                placeholder="Общая justification reviewer"
              />
              <textarea
                value={aiOverrideNote}
                onChange={(e) => setAiOverrideNote(e.target.value)}
                className="input-field min-h-[100px] resize-y"
                placeholder="AI override note, если reviewer не согласен с AI observations"
              />
              <button
                onClick={() => void handleSaveAssessment()}
                disabled={savingAssessment}
                className="btn-primary w-full"
              >
                {savingAssessment ? <Spinner /> : (
                  <>
                    <Save className="h-4 w-4" />
                    Сохранить assessment
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Финальное решение</h3>
            <select
              value={decisionStatus}
              onChange={(e) => setDecisionStatus(e.target.value as ApplicationStatus)}
              className="input-field mb-3"
            >
              <option value="WAITING_DOCUMENTS">{STATUS_LABELS.WAITING_DOCUMENTS}</option>
              <option value="APPROVED">{STATUS_LABELS.APPROVED}</option>
              <option value="REJECTED">{STATUS_LABELS.REJECTED}</option>
            </select>
            <textarea
              value={decisionComment}
              onChange={(e) => setDecisionComment(e.target.value)}
              className="input-field min-h-[100px] resize-y"
              placeholder="Комментарий к финальному решению"
            />
            <div className="mt-3 rounded-xl bg-surface-50 p-4 text-sm text-surface-600">
              {workspace.documentSummary.canApprove
                ? 'Все документы подтверждены: заявку можно approve.'
                : 'Пока есть pending/rejected документы, approve будет заблокирован.'}
            </div>
            <button
              onClick={() => void handleFinalizeDecision()}
              disabled={savingDecision}
              className="btn-primary mt-4 w-full"
            >
              {savingDecision ? <Spinner /> : 'Сохранить финальное решение'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
