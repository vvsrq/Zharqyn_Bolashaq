import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi } from '@/api/admin';
import { catalogApi } from '@/api/catalog';
import { documentsApi } from '@/api/documents';
import { monitoringApi } from '@/api/monitoring';
import { reviewApi } from '@/api/review';
import { AiAnalysisCard } from '@/components/review/AiAnalysisCard';
import { Modal, PageLoader, Spinner, StatusBadge } from '@/components/ui';
import type {
  ActivateMonitoringRecipientRequest,
  Application,
  ApplicationDocument,
  ApplicationStatus,
  MonitoringRecipient,
  Program,
  ReviewWorkspace,
} from '@/types';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_LEVEL_LABELS,
  ACHIEVEMENT_RESULT_LABELS,
  COMPLIANCE_STATUS_COLORS,
  COMPLIANCE_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_VERIFICATION_COLORS,
  DOCUMENT_VERIFICATION_LABELS,
  MONITORING_STATUS_COLORS,
  MONITORING_STATUS_LABELS,
  REVIEW_RECOMMENDATION_COLORS,
  REVIEW_RECOMMENDATION_LABELS,
  STATUS_LABELS,
  downloadBlob,
  formatDateTime,
  formatGender,
  formatNumber,
} from '@/utils/helpers';
import {
  Activity,
  ArrowLeft,
  BrainCircuit,
  Download,
  FileText,
  MessageSquare,
  RefreshCw,
  Save,
  UserRoundSearch,
} from 'lucide-react';
import toast from 'react-hot-toast';

const ALL_STATUSES: ApplicationStatus[] = [
  'DRAFT',
  'SUBMITTED',
  'ENT_VERIFIED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'WAITING_DOCUMENTS',
];

const emptyMonitoringForm: ActivateMonitoringRecipientRequest = {
  institutionName: '',
  specialization: '',
  grantPeriodLabel: '',
  grantStartDate: '',
  grantEndDate: '',
  minimumGpa: 2.67,
  notes: '',
};

export function AdminApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [reviewWorkspace, setReviewWorkspace] = useState<ReviewWorkspace | null>(null);
  const [programs, setPrograms] = useState<Record<string, Program>>({});
  const [monitoringRecipient, setMonitoringRecipient] = useState<MonitoringRecipient | null>(null);
  const [loading, setLoading] = useState(true);
  const [newStatus, setNewStatus] = useState<ApplicationStatus | ''>('');
  const [comment, setComment] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [assigningReviewer, setAssigningReviewer] = useState(false);
  const [isMonitoringModalOpen, setIsMonitoringModalOpen] = useState(false);
  const [activatingMonitoring, setActivatingMonitoring] = useState(false);
  const [monitoringForm, setMonitoringForm] = useState<ActivateMonitoringRecipientRequest>(emptyMonitoringForm);

  useEffect(() => {
    if (!id) {
      return;
    }

    void loadData(id);
  }, [id]);

  const loadData = async (applicationId: string) => {
    setLoading(true);
    try {
      const [appRes, docsRes] = await Promise.all([
        adminApi.getApplicationDetails(applicationId),
        documentsApi.getDocuments(applicationId),
      ]);
      setApplication(appRes.data);
      setDocuments(docsRes.data);
      setNewStatus(appRes.data.status);

      await Promise.allSettled([
        loadReviewWorkspace(applicationId),
        loadMonitoringRecipient(applicationId),
        loadPrograms(appRes.data.preferences ?? []),
      ]);
    } catch {
      toast.error('Не удалось загрузить заявку');
    } finally {
      setLoading(false);
    }
  };

  const loadReviewWorkspace = async (applicationId: string) => {
    try {
      const { data } = await reviewApi.getWorkspace(applicationId);
      setReviewWorkspace(data);
      setReviewerEmail(data.assignment?.reviewerEmail || '');
    } catch (err: any) {
      if (![403, 404, 503].includes(err?.response?.status)) {
        toast.error('Не удалось загрузить review context');
      }
      setReviewWorkspace(null);
    }
  };

  const loadPrograms = async (prefs: { programId: string }[]) => {
    const ids = Array.from(new Set(prefs.map((p) => p.programId).filter(Boolean)));
    if (ids.length === 0) return;
    const results = await Promise.allSettled(ids.map((pid) => catalogApi.getProgramById(pid)));
    const map: Record<string, Program> = {};
    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        map[ids[idx]] = res.value.data;
      }
    });
    setPrograms((prev) => ({ ...prev, ...map }));
  };

  const loadMonitoringRecipient = async (applicationId: string) => {
    try {
      const { data } = await monitoringApi.getRecipient(applicationId);
      setMonitoringRecipient(data);
    } catch (err: any) {
      if (err?.response?.status !== 404 && err?.response?.status !== 503) {
        toast.error('Не удалось загрузить monitoring context');
      }
      setMonitoringRecipient(null);
    }
  };

  const handleStatusChange = async () => {
    if (!id || !newStatus) {
      return;
    }

    setSaving(true);
    try {
      await adminApi.updateApplicationStatus(id, newStatus);
      setApplication((prev) => (prev ? { ...prev, status: newStatus } : prev));
      toast.success('Статус обновлён');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка обновления статуса');
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async () => {
    if (!id || !comment.trim()) {
      return;
    }

    setSaving(true);
    try {
      await adminApi.addApplicationComment(id, comment);
      setApplication((prev) => (prev ? { ...prev, comment } : prev));
      toast.success('Комментарий добавлен');
      setComment('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка добавления комментария');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignReviewer = async () => {
    if (!id || !reviewerEmail.trim()) {
      return;
    }

    setAssigningReviewer(true);
    try {
      await reviewApi.assignReviewer(id, { reviewerEmail: reviewerEmail.trim() });
      toast.success('Reviewer назначен');
      await loadReviewWorkspace(id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось назначить reviewer');
    } finally {
      setAssigningReviewer(false);
    }
  };

  const handleActivateMonitoring = async () => {
    if (!id) {
      return;
    }

    setActivatingMonitoring(true);
    try {
      const { data } = await monitoringApi.activateRecipient(id, {
        institutionName: monitoringForm.institutionName.trim(),
        specialization: monitoringForm.specialization.trim(),
        grantPeriodLabel: monitoringForm.grantPeriodLabel.trim(),
        grantStartDate: monitoringForm.grantStartDate || undefined,
        grantEndDate: monitoringForm.grantEndDate || undefined,
        minimumGpa: monitoringForm.minimumGpa,
        notes: monitoringForm.notes?.trim() || undefined,
      });
      setMonitoringRecipient(data);
      setMonitoringForm(emptyMonitoringForm);
      setIsMonitoringModalOpen(false);
      toast.success('Мониторинг активирован');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось активировать мониторинг');
    } finally {
      setActivatingMonitoring(false);
    }
  };

  if (loading || !application) {
    return <PageLoader />;
  }

  const pd = application.personalData;
  const ed = application.education;
  const generalDocuments = documents.filter((doc) => !doc.achievementId);
  const getAchievementDocuments = (achievementId?: string) =>
    achievementId ? documents.filter((doc) => doc.achievementId === achievementId) : [];

  const handleDownload = async (doc: ApplicationDocument) => {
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

  return (
    <div>
      <Link to="/admin" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        К списку заявок
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            Заявка #{application.id.slice(0, 8)}
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            {application.userEmail} • Создана: {formatDateTime(application.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={application.status} />
          <Link to={`/review/applications/${application.id}`} className="btn-secondary">
            <UserRoundSearch className="h-4 w-4" />
            Review workspace
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Личные данные</h3>
            {pd ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">ФИО</dt><dd className="font-medium">{pd.firstName} {pd.lastName} {pd.patronymic}</dd></div>
                <div><dt className="text-surface-500">ИИН</dt><dd className="font-mono font-medium">{application.iin}</dd></div>
                <div><dt className="text-surface-500">Дата рождения</dt><dd>{pd.birthDate}</dd></div>
                <div><dt className="text-surface-500">Пол</dt><dd>{formatGender(pd.gender)}</dd></div>
                <div><dt className="text-surface-500">Телефон</dt><dd>{pd.phone}</dd></div>
                <div><dt className="text-surface-500">Гражданство</dt><dd>{pd.nationality}</dd></div>
                <div><dt className="text-surface-500">Город</dt><dd>{pd.city}</dd></div>
                <div><dt className="text-surface-500">Адрес</dt><dd>{pd.address}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">Не заполнены</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Образование</h3>
            {ed ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">Школа</dt><dd className="font-medium">{ed.schoolName}</dd></div>
                <div><dt className="text-surface-500">Год выпуска</dt><dd>{ed.graduationYear}</dd></div>
                <div><dt className="text-surface-500">GPA</dt><dd>{ed.gpa}/5</dd></div>
                <div><dt className="text-surface-500">Балл ЕНТ</dt><dd className="font-mono text-lg font-bold text-brand-600">{ed.entScore}/140</dd></div>
                <div><dt className="text-surface-500">Сертификат ЕНТ</dt><dd className="font-mono">{ed.entCertificateNum}</dd></div>
                <div><dt className="text-surface-500">Профиль</dt><dd>{ed.entProfile}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">Не заполнены</p>
            )}
          </div>

          {application.preferences && application.preferences.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">Приоритеты</h3>
              <div className="space-y-3">
                {application.preferences.map((p) => {
                  const program = programs[p.programId];
                  return (
                    <div key={p.priority} className="rounded-xl bg-surface-50 p-4 text-sm">
                      <span className="mr-3 font-bold text-brand-600">#{p.priority}</span>
                      {program ? (
                        <>
                          <span className="font-medium text-surface-800">{program.programName}</span>
                          <span className="mx-2 text-surface-400">•</span>
                          <span className="text-surface-600">{program.universityName}</span>
                        </>
                      ) : (
                        <>
                          Программа: <span className="font-mono">{p.programId.slice(0, 12)}...</span> • ВУЗ:{' '}
                          <span className="font-mono">{p.universityId.slice(0, 12)}...</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Достижения</h3>
            {application.achievements && application.achievements.length > 0 ? (
              <div className="space-y-3">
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
                      <div className="mt-3 space-y-2 border-t border-surface-200 pt-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-surface-500">
                          Подтверждающие документы
                        </p>
                        {getAchievementDocuments(achievement.id).map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded-lg border border-surface-200 bg-white px-3 py-2"
                          >
                            <div>
                              <p className="text-sm font-medium text-surface-800">{doc.fileName}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-surface-500">{DOCUMENT_TYPE_LABELS[doc.type]}</span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                                  }`}
                                >
                                  {DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}
                                </span>
                              </div>
                              {doc.reviewComment && (
                                <p className="mt-1 text-xs text-red-600">{doc.reviewComment}</p>
                              )}
                            </div>
                            <button
                              onClick={() => void handleDownload(doc)}
                              className="text-brand-600 transition-colors hover:text-brand-700"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-surface-400">Достижения не добавлены</p>
            )}
          </div>

          <div className="card overflow-hidden">
            <h3 className="mb-4 font-display text-xl text-surface-800">Эссе и мотивация</h3>
            <div className="space-y-3">
              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  Эссе
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {application.essay?.trim() || <span className="text-surface-400 italic">Эссе пока не добавлено</span>}
                </div>
              </details>

              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  Мотивационное письмо
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {application.motivationLetter?.trim() || <span className="text-surface-400 italic">Мотивационное письмо пока не добавлено</span>}
                </div>
              </details>
            </div>
          </div>

          <AiAnalysisCard aiAnalysis={reviewWorkspace?.aiAnalysis} compact />

          {generalDocuments.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">Основные документы</h3>
              <div className="space-y-3">
                {generalDocuments.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl bg-surface-50 p-4">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-brand-500" />
                      <div>
                        <p className="text-sm font-medium">{doc.fileName}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <p className="text-xs text-surface-500">{DOCUMENT_TYPE_LABELS[doc.type]}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                            }`}
                          >
                            {DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}
                          </span>
                        </div>
                        {doc.reviewComment && (
                          <p className="mt-1 text-xs text-red-600">{doc.reviewComment}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => void handleDownload(doc)}
                      className="text-brand-600 transition-colors hover:text-brand-700"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <RefreshCw className="h-5 w-5 text-brand-500" />
              Изменить статус
            </h3>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
              className="input-field mb-3"
            >
              {ALL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            <button
              onClick={() => void handleStatusChange()}
              disabled={saving || newStatus === application.status}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : 'Обновить статус'}
            </button>
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <MessageSquare className="h-5 w-5 text-brand-500" />
              Комментарий
            </h3>
            {application.comment && (
              <div className="mb-4 rounded-lg bg-surface-50 p-3">
                <p className="text-xs text-surface-500">Текущий комментарий:</p>
                <p className="mt-1 text-sm text-surface-700">{application.comment}</p>
              </div>
            )}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="input-field mb-3 min-h-[100px] resize-y"
              placeholder="Комментарий для абитуриента"
            />
            <button
              onClick={() => void handleAddComment()}
              disabled={saving || !comment.trim()}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : 'Добавить комментарий'}
            </button>
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <UserRoundSearch className="h-5 w-5 text-brand-500" />
              Review coordination
            </h3>

            {reviewWorkspace?.assignment ? (
              <div className="mb-4 rounded-xl bg-surface-50 p-4 text-sm">
                <p className="text-surface-500">Назначенный reviewer</p>
                <p className="mt-1 font-semibold text-surface-800">
                  {reviewWorkspace.assignment.reviewerEmail}
                </p>
                <p className="mt-1 text-xs text-surface-500">
                  Назначено: {formatDateTime(reviewWorkspace.assignment.assignedAt)}
                </p>
              </div>
            ) : (
              <p className="mb-4 text-sm text-surface-400">Reviewer пока не назначен</p>
            )}

            <div className="space-y-3">
              <input
                type="email"
                value={reviewerEmail}
                onChange={(e) => setReviewerEmail(e.target.value)}
                className="input-field"
                placeholder="reviewer@example.com"
              />
              <button
                onClick={() => void handleAssignReviewer()}
                disabled={assigningReviewer || !reviewerEmail.trim()}
                className="btn-primary w-full"
              >
                {assigningReviewer ? <Spinner /> : 'Назначить reviewer'}
              </button>
            </div>

            {reviewWorkspace?.assessment && (
              <div className="mt-4 space-y-3 rounded-xl border border-surface-200 p-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-surface-500">Recommendation</p>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      REVIEW_RECOMMENDATION_COLORS[reviewWorkspace.assessment.recommendation]
                    }`}
                  >
                    {REVIEW_RECOMMENDATION_LABELS[reviewWorkspace.assessment.recommendation]}
                  </span>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-surface-500">Justification</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-surface-700">
                    {reviewWorkspace.assessment.justification}
                  </p>
                </div>
                {reviewWorkspace.assessment.finalStatus && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-surface-500">Финальный статус</p>
                    <p className="mt-1 text-sm font-semibold text-surface-800">
                      {STATUS_LABELS[reviewWorkspace.assessment.finalStatus]}
                    </p>
                  </div>
                )}
              </div>
            )}

            {reviewWorkspace?.documentSummary && (
              <div className="mt-4 rounded-xl bg-surface-50 p-4 text-sm text-surface-700">
                <p className="font-semibold text-surface-800">Документы</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <span>Всего: {reviewWorkspace.documentSummary.totalDocuments}</span>
                  <span>Approved: {reviewWorkspace.documentSummary.approvedDocuments}</span>
                  <span>Pending: {reviewWorkspace.documentSummary.pendingDocuments}</span>
                  <span>Rejected: {reviewWorkspace.documentSummary.rejectedDocuments}</span>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <Activity className="h-5 w-5 text-brand-500" />
              Monitoring
            </h3>

            {monitoringRecipient ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      MONITORING_STATUS_COLORS[monitoringRecipient.status]
                    }`}
                  >
                    {MONITORING_STATUS_LABELS[monitoringRecipient.status]}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      COMPLIANCE_STATUS_COLORS[monitoringRecipient.currentComplianceStatus]
                    }`}
                  >
                    {COMPLIANCE_STATUS_LABELS[monitoringRecipient.currentComplianceStatus]}
                  </span>
                </div>

                <div className="rounded-xl bg-surface-50 p-4 text-sm">
                  <p className="text-surface-500">Минимальный GPA</p>
                  <p className="mt-1 text-xl font-semibold text-surface-800">
                    {formatNumber(monitoringRecipient.minimumGpa)}
                  </p>
                  <p className="mt-2 text-surface-500">Последний GPA</p>
                  <p className="mt-1 text-lg font-semibold text-surface-800">
                    {formatNumber(monitoringRecipient.latestRecordedGpa)}
                  </p>
                  <p className="mt-2 text-xs text-surface-500">
                    Активировано: {formatDateTime(monitoringRecipient.activatedAt)}
                  </p>
                </div>

                <Link to={`/admin/monitoring/${application.id}`} className="btn-primary w-full">
                  <BrainCircuit className="h-4 w-4" />
                  Открыть monitoring card
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-surface-500">
                  Monitoring пока не активирован. После одобрения заявки здесь можно завести
                  грантополучателя и настроить threshold по GPA.
                </p>
                <button
                  onClick={() => setIsMonitoringModalOpen(true)}
                  disabled={application.status !== 'APPROVED'}
                  className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Активировать monitoring
                </button>
                {application.status !== 'APPROVED' && (
                  <p className="text-xs text-amber-700">
                    Сначала заявка должна быть в статусе {STATUS_LABELS.APPROVED}.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={isMonitoringModalOpen}
        onClose={() => setIsMonitoringModalOpen(false)}
        title="Активировать monitoring"
      >
        <div className="space-y-4">
          <input
            type="text"
            value={monitoringForm.institutionName}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, institutionName: e.target.value }))
            }
            className="input-field"
            placeholder="Учебное заведение"
          />
          <input
            type="text"
            value={monitoringForm.specialization}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, specialization: e.target.value }))
            }
            className="input-field"
            placeholder="Специализация"
          />
          <input
            type="text"
            value={monitoringForm.grantPeriodLabel}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, grantPeriodLabel: e.target.value }))
            }
            className="input-field"
            placeholder="Период гранта, например 2025-2029"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              type="date"
              value={monitoringForm.grantStartDate}
              onChange={(e) =>
                setMonitoringForm((prev) => ({ ...prev, grantStartDate: e.target.value }))
              }
              className="input-field"
            />
            <input
              type="date"
              value={monitoringForm.grantEndDate}
              onChange={(e) =>
                setMonitoringForm((prev) => ({ ...prev, grantEndDate: e.target.value }))
              }
              className="input-field"
            />
          </div>
          <input
            type="number"
            min="0"
            max="5"
            step="0.01"
            value={monitoringForm.minimumGpa ?? ''}
            onChange={(e) =>
              setMonitoringForm((prev) => ({
                ...prev,
                minimumGpa: e.target.value ? Number(e.target.value) : undefined,
              }))
            }
            className="input-field"
            placeholder="Минимальный GPA"
          />
          <textarea
            value={monitoringForm.notes || ''}
            onChange={(e) => setMonitoringForm((prev) => ({ ...prev, notes: e.target.value }))}
            className="input-field min-h-[120px] resize-y"
            placeholder="Примечания по monitoring workflow"
          />
          <button
            onClick={() => void handleActivateMonitoring()}
            disabled={
              activatingMonitoring ||
              !monitoringForm.institutionName.trim() ||
              !monitoringForm.specialization.trim() ||
              !monitoringForm.grantPeriodLabel.trim()
            }
            className="btn-primary w-full"
          >
            {activatingMonitoring ? <Spinner /> : (
              <>
                <Save className="h-4 w-4" />
                Активировать
              </>
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}
