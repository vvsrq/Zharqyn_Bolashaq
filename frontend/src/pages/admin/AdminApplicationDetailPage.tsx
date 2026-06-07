import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
  COMPLIANCE_STATUS_COLORS,
  DOCUMENT_VERIFICATION_COLORS,
  MONITORING_STATUS_COLORS,
  REVIEW_RECOMMENDATION_COLORS,
  downloadBlob,
  formatDateTime,
  formatNumber,
} from '@/utils/helpers';
import {
  programDisplayName,
  universityDisplayName,
  translateDict,
} from '@/utils/catalogLocale';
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
  const { t } = useTranslation();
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
    if (!id) return;
    void loadData(id);
  }, [id]);

  const genderLabel = (g: string | null | undefined) =>
    !g ? t('common.dash') : g === 'MALE' ? t('common.male') : g === 'FEMALE' ? t('common.female') : g;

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
      toast.error(t('admin.appDetail.loadError'));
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
        toast.error(t('admin.appDetail.reviewLoadError'));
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
        toast.error(t('admin.appDetail.monitoringLoadError'));
      }
      setMonitoringRecipient(null);
    }
  };

  const handleStatusChange = async () => {
    if (!id || !newStatus) return;

    setSaving(true);
    try {
      await adminApi.updateApplicationStatus(id, newStatus);
      setApplication((prev) => (prev ? { ...prev, status: newStatus } : prev));
      toast.success(t('admin.appDetail.statusUpdated'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.appDetail.statusError'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async () => {
    if (!id || !comment.trim()) return;

    setSaving(true);
    try {
      await adminApi.addApplicationComment(id, comment);
      setApplication((prev) => (prev ? { ...prev, comment } : prev));
      toast.success(t('admin.appDetail.commentAdded'));
      setComment('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.appDetail.commentError'));
    } finally {
      setSaving(false);
    }
  };

  const handleAssignReviewer = async () => {
    if (!id || !reviewerEmail.trim()) return;

    setAssigningReviewer(true);
    try {
      await reviewApi.assignReviewer(id, { reviewerEmail: reviewerEmail.trim() });
      toast.success(t('admin.appDetail.reviewerAssigned'));
      await loadReviewWorkspace(id);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.appDetail.reviewerError'));
    } finally {
      setAssigningReviewer(false);
    }
  };

  const handleActivateMonitoring = async () => {
    if (!id) return;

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
      toast.success(t('admin.appDetail.monitoringActivated'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.appDetail.monitoringActivateError'));
    } finally {
      setActivatingMonitoring(false);
    }
  };

  if (loading || !application) return <PageLoader />;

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
      toast.error(t('admin.appDetail.downloadError'));
    }
  };

  return (
    <div>
      <Link to="/admin" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        {t('admin.appDetail.backToList')}
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            {t('admin.appDetail.appNumber', { id: application.id.slice(0, 8) })}
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            {t('admin.appDetail.createdAt', { email: application.userEmail, date: formatDateTime(application.createdAt) })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={application.status} />
          <Link to={`/review/applications/${application.id}`} className="btn-secondary">
            <UserRoundSearch className="h-4 w-4" />
            {t('admin.appDetail.reviewWorkspace')}
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.personalData')}</h3>
            {pd ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">{t('admin.appDetail.fullName')}</dt><dd className="font-medium">{pd.firstName} {pd.lastName} {pd.patronymic}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.iin')}</dt><dd className="font-mono font-medium">{application.iin}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.birthDate')}</dt><dd>{pd.birthDate}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.gender')}</dt><dd>{genderLabel(pd.gender)}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.phone')}</dt><dd>{pd.phone}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.nationality')}</dt><dd>{pd.nationality}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.city')}</dt><dd>{translateDict('catalogDict.city', pd.city)}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.address')}</dt><dd>{pd.address}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">{t('admin.appDetail.notFilled')}</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.education')}</h3>
            {ed ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">{t('admin.appDetail.school')}</dt><dd className="font-medium">{ed.schoolName}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.graduationYear')}</dt><dd>{ed.graduationYear}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.gpa')}</dt><dd>{ed.gpa}/5</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.entScore')}</dt><dd className="font-mono text-lg font-bold text-brand-600">{ed.entScore}/140</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.entCertificate')}</dt><dd className="font-mono">{ed.entCertificateNum}</dd></div>
                <div><dt className="text-surface-500">{t('admin.appDetail.entProfile')}</dt><dd>{translateDict('catalogDict.entProfile', ed.entProfile)}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">{t('admin.appDetail.notFilled')}</p>
            )}
          </div>

          {application.preferences && application.preferences.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.preferences')}</h3>
              <div className="space-y-3">
                {application.preferences.map((p) => {
                  const program = programs[p.programId];
                  return (
                    <div key={p.priority} className="rounded-xl bg-surface-50 p-4 text-sm">
                      <span className="mr-3 font-bold text-brand-600">#{p.priority}</span>
                      {program ? (
                        <>
                          <span className="font-medium text-surface-800">{programDisplayName(program)}</span>
                          <span className="mx-2 text-surface-400">•</span>
                          <span className="text-surface-600">{universityDisplayName(program)}</span>
                        </>
                      ) : (
                        <>
                          {t('admin.appDetail.preferenceFallback', {
                            programId: `${p.programId.slice(0, 12)}...`,
                            universityId: `${p.universityId.slice(0, 12)}...`,
                          })}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.achievements')}</h3>
            {application.achievements && application.achievements.length > 0 ? (
              <div className="space-y-3">
                {application.achievements.map((achievement, index) => (
                  <div
                    key={achievement.id || `${achievement.title}-${index}`}
                    className="rounded-xl bg-surface-50 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                        {t(`achievementCategory.${achievement.category}`)}
                      </span>
                      <span className="font-medium text-surface-800">{achievement.title}</span>
                      <span className="text-sm text-surface-400">•</span>
                      <span className="text-sm text-surface-500">{achievement.year}</span>
                    </div>
                    {(achievement.achievementLevel || achievement.result || achievement.subjectArea) && (
                      <p className="mt-2 text-sm text-surface-500">
                        {achievement.achievementLevel
                          ? t(`achievementLevel.${achievement.achievementLevel}`)
                          : t('admin.appDetail.levelNotSet')}
                        {achievement.result ? ` • ${t(`achievementResult.${achievement.result}`)}` : ''}
                        {achievement.subjectArea ? ` • ${achievement.subjectArea}` : ''}
                      </p>
                    )}
                    {achievement.description && (
                      <p className="mt-2 text-sm text-surface-600">{achievement.description}</p>
                    )}
                    {getAchievementDocuments(achievement.id).length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-surface-200 pt-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-surface-500">
                          {t('admin.appDetail.supportingDocs')}
                        </p>
                        {getAchievementDocuments(achievement.id).map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded-lg border border-surface-200 bg-white px-3 py-2"
                          >
                            <div>
                              <p className="text-sm font-medium text-surface-800">{doc.fileName}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-surface-500">{t(`documentType.${doc.type}`)}</span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                    DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                                  }`}
                                >
                                  {t(`documentVerification.${doc.verificationStatus || 'PENDING'}`)}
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
              <p className="text-sm text-surface-400">{t('admin.appDetail.achievementsEmpty')}</p>
            )}
          </div>

          <div className="card overflow-hidden">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.narrative')}</h3>
            <div className="space-y-3">
              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  {t('admin.appDetail.essay')}
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {application.essay?.trim() || <span className="text-surface-400 italic">{t('admin.appDetail.essayEmpty')}</span>}
                </div>
              </details>

              <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
                  {t('admin.appDetail.motivation')}
                  <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
                </summary>
                <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
                  {application.motivationLetter?.trim() || <span className="text-surface-400 italic">{t('admin.appDetail.motivationEmpty')}</span>}
                </div>
              </details>
            </div>
          </div>

          <AiAnalysisCard aiAnalysis={reviewWorkspace?.aiAnalysis} compact />

          {generalDocuments.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.appDetail.mainDocs')}</h3>
              <div className="space-y-3">
                {generalDocuments.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl bg-surface-50 p-4">
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-brand-500" />
                      <div>
                        <p className="text-sm font-medium">{doc.fileName}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <p className="text-xs text-surface-500">{t(`documentType.${doc.type}`)}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                            }`}
                          >
                            {t(`documentVerification.${doc.verificationStatus || 'PENDING'}`)}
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
              {t('admin.appDetail.changeStatus')}
            </h3>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ApplicationStatus)}
              className="input-field mb-3"
            >
              {ALL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`status.${status}`)}
                </option>
              ))}
            </select>
            <button
              onClick={() => void handleStatusChange()}
              disabled={saving || newStatus === application.status}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : t('admin.appDetail.updateStatus')}
            </button>
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <MessageSquare className="h-5 w-5 text-brand-500" />
              {t('admin.appDetail.comment')}
            </h3>
            {application.comment && (
              <div className="mb-4 rounded-lg bg-surface-50 p-3">
                <p className="text-xs text-surface-500">{t('admin.appDetail.currentComment')}</p>
                <p className="mt-1 text-sm text-surface-700">{application.comment}</p>
              </div>
            )}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="input-field mb-3 min-h-[100px] resize-y"
              placeholder={t('admin.appDetail.commentPlaceholder')}
            />
            <button
              onClick={() => void handleAddComment()}
              disabled={saving || !comment.trim()}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : t('admin.appDetail.addComment')}
            </button>
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <UserRoundSearch className="h-5 w-5 text-brand-500" />
              {t('admin.appDetail.reviewCoordination')}
            </h3>

            {reviewWorkspace?.assignment ? (
              <div className="mb-4 rounded-xl bg-surface-50 p-4 text-sm">
                <p className="text-surface-500">{t('admin.appDetail.assignedReviewer')}</p>
                <p className="mt-1 font-semibold text-surface-800">
                  {reviewWorkspace.assignment.reviewerEmail}
                </p>
                <p className="mt-1 text-xs text-surface-500">
                  {t('admin.appDetail.assignedAt', { date: formatDateTime(reviewWorkspace.assignment.assignedAt) })}
                </p>
              </div>
            ) : (
              <p className="mb-4 text-sm text-surface-400">{t('admin.appDetail.noReviewer')}</p>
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
                {assigningReviewer ? <Spinner /> : t('admin.appDetail.assignReviewer')}
              </button>
            </div>

            {reviewWorkspace?.assessment && (
              <div className="mt-4 space-y-3 rounded-xl border border-surface-200 p-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-surface-500">{t('admin.appDetail.recommendation')}</p>
                  <span
                    className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      REVIEW_RECOMMENDATION_COLORS[reviewWorkspace.assessment.recommendation]
                    }`}
                  >
                    {t(`review.${reviewWorkspace.assessment.recommendation}`)}
                  </span>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-surface-500">{t('admin.appDetail.justification')}</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-surface-700">
                    {reviewWorkspace.assessment.justification}
                  </p>
                </div>
                {reviewWorkspace.assessment.finalStatus && (
                  <div>
                    <p className="text-xs uppercase tracking-wide text-surface-500">{t('admin.appDetail.finalStatus')}</p>
                    <p className="mt-1 text-sm font-semibold text-surface-800">
                      {t(`status.${reviewWorkspace.assessment.finalStatus}`)}
                    </p>
                  </div>
                )}
              </div>
            )}

            {reviewWorkspace?.documentSummary && (
              <div className="mt-4 rounded-xl bg-surface-50 p-4 text-sm text-surface-700">
                <p className="font-semibold text-surface-800">{t('admin.appDetail.documents')}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <span>{t('admin.appDetail.totalDocs', { count: reviewWorkspace.documentSummary.totalDocuments })}</span>
                  <span>{t('admin.appDetail.approvedDocs', { count: reviewWorkspace.documentSummary.approvedDocuments })}</span>
                  <span>{t('admin.appDetail.pendingDocs', { count: reviewWorkspace.documentSummary.pendingDocuments })}</span>
                  <span>{t('admin.appDetail.rejectedDocs', { count: reviewWorkspace.documentSummary.rejectedDocuments })}</span>
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 flex items-center gap-2 font-display text-lg text-surface-800">
              <Activity className="h-5 w-5 text-brand-500" />
              {t('admin.appDetail.monitoring')}
            </h3>

            {monitoringRecipient ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      MONITORING_STATUS_COLORS[monitoringRecipient.status]
                    }`}
                  >
                    {t(`monitoring.${monitoringRecipient.status}`)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      COMPLIANCE_STATUS_COLORS[monitoringRecipient.currentComplianceStatus]
                    }`}
                  >
                    {t(`compliance.${monitoringRecipient.currentComplianceStatus}`)}
                  </span>
                </div>

                <div className="rounded-xl bg-surface-50 p-4 text-sm">
                  <p className="text-surface-500">{t('admin.appDetail.minGpa')}</p>
                  <p className="mt-1 text-xl font-semibold text-surface-800">
                    {formatNumber(monitoringRecipient.minimumGpa)}
                  </p>
                  <p className="mt-2 text-surface-500">{t('admin.appDetail.lastGpa')}</p>
                  <p className="mt-1 text-lg font-semibold text-surface-800">
                    {formatNumber(monitoringRecipient.latestRecordedGpa)}
                  </p>
                  <p className="mt-2 text-xs text-surface-500">
                    {t('admin.appDetail.activatedAt', { date: formatDateTime(monitoringRecipient.activatedAt) })}
                  </p>
                </div>

                <Link to={`/admin/monitoring/${application.id}`} className="btn-primary w-full">
                  <BrainCircuit className="h-4 w-4" />
                  {t('admin.appDetail.openMonitoring')}
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-surface-500">{t('admin.appDetail.monitoringInactive')}</p>
                <button
                  onClick={() => setIsMonitoringModalOpen(true)}
                  disabled={application.status !== 'APPROVED'}
                  className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('admin.appDetail.activateMonitoring')}
                </button>
                {application.status !== 'APPROVED' && (
                  <p className="text-xs text-amber-700">
                    {t('admin.appDetail.approvalRequired', { status: t('status.APPROVED') })}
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
        title={t('admin.appDetail.monitoringModalTitle')}
      >
        <div className="space-y-4">
          <input
            type="text"
            value={monitoringForm.institutionName}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, institutionName: e.target.value }))
            }
            className="input-field"
            placeholder={t('admin.appDetail.institutionPlaceholder')}
          />
          <input
            type="text"
            value={monitoringForm.specialization}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, specialization: e.target.value }))
            }
            className="input-field"
            placeholder={t('admin.appDetail.specializationPlaceholder')}
          />
          <input
            type="text"
            value={monitoringForm.grantPeriodLabel}
            onChange={(e) =>
              setMonitoringForm((prev) => ({ ...prev, grantPeriodLabel: e.target.value }))
            }
            className="input-field"
            placeholder={t('admin.appDetail.grantPeriodPlaceholder')}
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
            placeholder={t('admin.appDetail.minGpaPlaceholder')}
          />
          <textarea
            value={monitoringForm.notes || ''}
            onChange={(e) => setMonitoringForm((prev) => ({ ...prev, notes: e.target.value }))}
            className="input-field min-h-[120px] resize-y"
            placeholder={t('admin.appDetail.notesPlaceholder')}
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
                {t('admin.appDetail.activate')}
              </>
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}
