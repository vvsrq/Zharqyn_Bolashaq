import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { applicationsApi } from '@/api/applications';
import { catalogApi } from '@/api/catalog';
import { documentsApi } from '@/api/documents';
import { statusApi } from '@/api/status';
import { StatusBadge, PageLoader } from '@/components/ui';
import type { Application, ApplicationDocument, ApplicationStatusResponse, ApplicationHistoryItem, Program } from '@/types';
import { ArrowLeft, FileText, Download } from 'lucide-react';
import {
  DOCUMENT_VERIFICATION_COLORS,
  STATUS_COLORS,
  downloadBlob,
  formatDateTime,
} from '@/utils/helpers';
import {
  programDisplayName,
  universityDisplayName,
  translateDict,
} from '@/utils/catalogLocale';
import type { ApplicationStatus } from '@/types';
import toast from 'react-hot-toast';

export function ApplicationDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [statusInfo, setStatusInfo] = useState<ApplicationStatusResponse | null>(null);
  const [history, setHistory] = useState<ApplicationHistoryItem[]>([]);
  const [programs, setPrograms] = useState<Record<string, Program>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      applicationsApi.getApplicationById(id),
      documentsApi.getDocuments(id),
      statusApi.getApplicationStatus(id),
      applicationsApi.getApplicationHistory(id)
    ])
      .then(([appRes, docsRes, statusRes, histRes]) => {
        setApplication(appRes.data);
        setDocuments(docsRes.data);
        setStatusInfo(statusRes.data);
        setHistory(histRes.data || []);
        const ids = Array.from(new Set((appRes.data.preferences ?? []).map((p) => p.programId).filter(Boolean)));
        if (ids.length > 0) {
          Promise.allSettled(ids.map((pid) => catalogApi.getProgramById(pid))).then((results) => {
            const map: Record<string, Program> = {};
            results.forEach((res, idx) => {
              if (res.status === 'fulfilled') map[ids[idx]] = res.value.data;
            });
            setPrograms(map);
          });
        }
      })
      .catch(() => toast.error(t('applicant.detail.loadError')))
      .finally(() => setLoading(false));
  }, [id, t]);

  if (loading || !application) return <PageLoader />;

  const pd = application.personalData;
  const ed = application.education;
  const generalDocuments = documents.filter((doc) => !doc.achievementId);
  const getAchievementDocuments = (achievementId?: string) =>
    achievementId ? documents.filter((doc) => doc.achievementId === achievementId) : [];

  const genderLabel = (g: string | null | undefined) =>
    !g ? t('common.dash') : g === 'MALE' ? t('common.male') : g === 'FEMALE' ? t('common.female') : g;

  const handleDownload = async (doc: ApplicationDocument) => {
    try {
      if (/^https?:\/\//i.test(doc.url)) {
        window.open(doc.url, '_blank', 'noopener,noreferrer');
        return;
      }

      const { data } = await documentsApi.downloadDocument(application.id, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error(t('applicant.detail.downloadError'));
    }
  };

  return (
    <div>
      <Link to="/dashboard" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        {t('applicant.detail.backToList')}
      </Link>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            {t('applicant.detail.appNumber', { id: application.id.slice(0, 8) })}
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            {t('applicant.detail.createdAt', { date: formatDateTime(application.createdAt) })}
          </p>
        </div>
        <StatusBadge status={application.status} />
      </div>

      {statusInfo?.comment && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="mb-2 text-sm font-semibold text-amber-800">{t('applicant.detail.adminComment')}</h3>
          <p className="text-sm text-amber-700">{statusInfo.comment}</p>
        </div>
      )}

      {history.length > 0 && (
        <div className="mb-6 card">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.history')}</h3>
          <div className="relative pl-4 border-l-2 border-surface-200 space-y-6">
            {history.map((item) => {
              const status = (item.toStatus || item.fromStatus) as ApplicationStatus | undefined;
              return (
                <div key={item.id} className="relative">
                  <div className="absolute -left-[21px] mt-1 h-3 w-3 rounded-full bg-brand-500 ring-4 ring-white" />
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-surface-700">
                      {t(`event.${item.eventType}`, { defaultValue: item.eventType })}
                    </span>
                    {status && (
                      <span className={`badge ${STATUS_COLORS[status]}`}>
                        {t(`status.${status}`)}
                      </span>
                    )}
                    <span className="text-xs text-surface-400 font-mono">
                      {formatDateTime(item.occurredAt)}
                    </span>
                  </div>
                  {item.comment && (
                    <p className="text-sm text-surface-600 bg-surface-50 p-2 rounded-lg mt-2 inline-block">
                      {item.comment}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.personalData')}</h3>
          {pd ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.fullName')}</dt><dd>{pd.firstName} {pd.lastName} {pd.patronymic}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.iin')}</dt><dd className="font-mono">{application.iin}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.birthDate')}</dt><dd>{pd.birthDate}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.gender')}</dt><dd>{genderLabel(pd.gender)}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.phone')}</dt><dd>{pd.phone}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.city')}</dt><dd>{translateDict('catalogDict.city', pd.city)}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.address')}</dt><dd>{pd.address}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.nationality')}</dt><dd>{pd.nationality}</dd></div>
            </dl>
          ) : (
            <p className="text-sm text-surface-400">{t('applicant.detail.notFilled')}</p>
          )}
        </div>

        <div className="card">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.education')}</h3>
          {ed ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.school')}</dt><dd>{ed.schoolName}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.graduationYear')}</dt><dd>{ed.graduationYear}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.gpa')}</dt><dd>{ed.gpa}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.entScore')}</dt><dd className="font-semibold text-brand-600">{ed.entScore}/140</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.entCertificate')}</dt><dd className="font-mono">{ed.entCertificateNum}</dd></div>
              <div className="flex justify-between"><dt className="text-surface-500">{t('applicant.detail.entProfile')}</dt><dd>{translateDict('catalogDict.entProfile', ed.entProfile)}</dd></div>
            </dl>
          ) : (
            <p className="text-sm text-surface-400">{t('applicant.detail.notFilled')}</p>
          )}
        </div>
      </div>

      {application.preferences && application.preferences.length > 0 && (
        <div className="card mt-6">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.preferences')}</h3>
          <div className="space-y-3">
            {application.preferences.map((p) => {
              const program = programs[p.programId];
              return (
                <div key={p.priority} className="rounded-xl bg-surface-50 p-4">
                  <span className="mr-3 text-sm font-bold text-brand-600">#{p.priority}</span>
                  {program ? (
                    <span className="text-sm">
                      <span className="font-medium text-surface-800">{programDisplayName(program)}</span>
                      <span className="mx-2 text-surface-400">•</span>
                      <span className="text-surface-600">{universityDisplayName(program)}</span>
                    </span>
                  ) : (
                    <span className="text-sm text-surface-700">
                      {t('applicant.detail.programFallback', {
                        programId: p.programId ? `${p.programId.slice(0, 8)}...` : '—',
                        universityId: p.universityId ? `${p.universityId.slice(0, 8)}...` : '—',
                      })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card mt-6">
        <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.achievements')}</h3>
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
                      : t('applicant.detail.levelNotSet')}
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
                      {t('applicant.detail.supportingDocs')}
                    </p>
                    {getAchievementDocuments(achievement.id).map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between rounded-lg border border-surface-200 bg-white px-3 py-2"
                      >
                        <div>
                          <p className="text-sm font-medium text-surface-800">{doc.fileName}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span className="text-xs text-surface-500">
                              {t(`documentType.${doc.type}`)}
                            </span>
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
                          onClick={() => handleDownload(doc)}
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
          <p className="text-sm text-surface-400">{t('applicant.detail.achievementsEmpty')}</p>
        )}
      </div>

      <div className="card mt-6 overflow-hidden">
        <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.narrative')}</h3>
        <div className="space-y-3">
          <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
              {t('applicant.detail.essay')}
              <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
            </summary>
            <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
              {application.essay?.trim() || <span className="text-surface-400 italic">{t('applicant.detail.essayEmpty')}</span>}
            </div>
          </details>

          <details className="group rounded-lg border border-surface-200 bg-white shadow-sm [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer items-center justify-between p-3 text-sm font-semibold text-surface-700 transition-colors hover:bg-surface-50">
              {t('applicant.detail.motivation')}
              <span className="text-surface-400 transition-transform group-open:rotate-180">▼</span>
            </summary>
            <div className="border-t border-surface-100 bg-surface-50 p-4 text-sm text-surface-700 whitespace-pre-wrap break-words leading-relaxed">
              {application.motivationLetter?.trim() || <span className="text-surface-400 italic">{t('applicant.detail.motivationEmpty')}</span>}
            </div>
          </details>
        </div>
      </div>

      {generalDocuments.length > 0 && (
        <div className="card mt-6">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('applicant.detail.mainDocs')}</h3>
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
                  onClick={() => handleDownload(doc)}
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
  );
}
