import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { adminApi } from '@/api/admin';
import { documentsApi } from '@/api/documents';
import { StatusBadge, PageLoader, Spinner } from '@/components/ui';
import type { Application, ApplicationDocument, ApplicationStatus } from '@/types';
import { ArrowLeft, FileText, Download, MessageSquare, RefreshCw } from 'lucide-react';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_LEVEL_LABELS,
  ACHIEVEMENT_RESULT_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_VERIFICATION_COLORS,
  DOCUMENT_VERIFICATION_LABELS,
  STATUS_LABELS,
  downloadBlob,
  formatDateTime,
} from '@/utils/helpers';
import toast from 'react-hot-toast';

const ALL_STATUSES: ApplicationStatus[] = [
  'DRAFT', 'SUBMITTED', 'ENT_VERIFIED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_DOCUMENTS',
];

export function AdminApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [newStatus, setNewStatus] = useState<ApplicationStatus | ''>('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      adminApi.getApplicationDetails(id),
      documentsApi.getDocuments(id),
    ])
      .then(([appRes, docsRes]) => {
        setApplication(appRes.data);
        setDocuments(docsRes.data);
        setNewStatus(appRes.data.status);
      })
      .catch(() => toast.error('Не удалось загрузить заявку'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleStatusChange = async () => {
    if (!id || !newStatus) return;
    setSaving(true);
    try {
      await adminApi.updateApplicationStatus(id, newStatus);
      setApplication((prev) => prev ? { ...prev, status: newStatus } : prev);
      toast.success('Статус обновлён');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка обновления статуса');
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async () => {
    if (!id || !comment.trim()) return;
    setSaving(true);
    try {
      await adminApi.addApplicationComment(id, comment);
      setApplication((prev) => prev ? { ...prev, comment } : prev);
      toast.success('Комментарий добавлен');
      setComment('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка добавления комментария');
    } finally {
      setSaving(false);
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
      toast.error('Не удалось скачать документ');
    }
  };

  return (
    <div>
      <Link to="/admin" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        К списку заявок
      </Link>

      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            Заявка #{application.id.slice(0, 8)}
          </h1>
          <p className="mt-1 text-sm text-surface-500">
            {application.userEmail} | Создана: {formatDateTime(application.createdAt)}
          </p>
        </div>
        <StatusBadge status={application.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content - 2 cols */}
        <div className="space-y-6 lg:col-span-2">
          {/* Personal Data */}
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
              <p className="text-sm text-surface-400">Не заполнены</p>
            )}
          </div>

          {/* Education */}
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Образование</h3>
            {ed ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-surface-500">Школа</dt><dd className="font-medium">{ed.schoolName}</dd></div>
                <div><dt className="text-surface-500">Год выпуска</dt><dd>{ed.graduationYear}</dd></div>
                <div><dt className="text-surface-500">GPA</dt><dd>{ed.gpa}/5</dd></div>
                <div>
                  <dt className="text-surface-500">Балл ЕНТ</dt>
                  <dd className="font-mono text-lg font-bold text-brand-600">{ed.entScore}/140</dd>
                </div>
                <div><dt className="text-surface-500">Сертификат ЕНТ</dt><dd className="font-mono">{ed.entCertificateNum}</dd></div>
                <div><dt className="text-surface-500">Профиль</dt><dd>{ed.entProfile}</dd></div>
              </dl>
            ) : (
              <p className="text-sm text-surface-400">Не заполнены</p>
            )}
          </div>

          {/* Preferences */}
          {application.preferences && application.preferences.length > 0 && (
            <div className="card">
              <h3 className="mb-4 font-display text-xl text-surface-800">Приоритеты</h3>
              <div className="space-y-3">
                {application.preferences.map((p) => (
                  <div key={p.priority} className="rounded-xl bg-surface-50 p-4 text-sm">
                    <span className="mr-3 font-bold text-brand-600">#{p.priority}</span>
                    Программа: <span className="font-mono">{p.programId.slice(0, 12)}...</span> | 
                    ВУЗ: <span className="font-mono">{p.universityId.slice(0, 12)}...</span>
                  </div>
                ))}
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
                                <span className="text-xs text-surface-500">
                                  {DOCUMENT_TYPE_LABELS[doc.type]}
                                </span>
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
              <p className="text-sm text-surface-400">Достижения не добавлены</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Эссе и мотивация</h3>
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

          {/* Documents */}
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

        {/* Sidebar - actions */}
        <div className="space-y-6">
          {/* Status change */}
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
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
            <button
              onClick={handleStatusChange}
              disabled={saving || newStatus === application.status}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : 'Обновить статус'}
            </button>
          </div>

          {/* Comment */}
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
              placeholder="Введите комментарий для абитуриента..."
            />
            <button
              onClick={handleAddComment}
              disabled={saving || !comment.trim()}
              className="btn-primary w-full"
            >
              {saving ? <Spinner /> : 'Добавить комментарий'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
