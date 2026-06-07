import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';
import { applicationsApi } from '@/api/applications';
import { StatusBadge, PageLoader, EmptyState } from '@/components/ui';
import type { ApplicationListItem } from '@/types';
import { Plus, FileText, Clock } from 'lucide-react';
import { formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

export function DashboardPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [applications, setApplications] = useState<ApplicationListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadApplications();
  }, []);

  const loadApplications = async () => {
    try {
      const { data } = await applicationsApi.getMyApplications();
      setApplications(data);
    } catch {
      toast.error(t('applicant.dashboard.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDraft = async () => {
    try {
      const { data } = await applicationsApi.createDraft();
      navigate(`/application/${data.id}/edit`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('applicant.dashboard.createError'));
    }
  };

  if (loading) return <PageLoader />;

  const isEditable = (status: ApplicationListItem['status']) =>
    status === 'DRAFT' || status === 'WAITING_DOCUMENTS';

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">
            {t('applicant.dashboard.welcome', { name: user?.firstName || t('applicant.dashboard.fallbackName') })}
          </h1>
          <p className="mt-1 text-surface-500">{t('applicant.dashboard.subtitle')}</p>
        </div>
        <button onClick={handleCreateDraft} className="btn-primary">
          <Plus className="h-5 w-5" />
          {t('applicant.dashboard.newApplication')}
        </button>
      </div>

      {applications.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-12 w-12" />}
          title={t('applicant.dashboard.emptyTitle')}
          description={t('applicant.dashboard.emptyDesc')}
          action={
            <button onClick={handleCreateDraft} className="btn-primary">
              <Plus className="h-5 w-5" />
              {t('applicant.dashboard.createApplication')}
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <Link
              key={app.id}
              to={isEditable(app.status) ? `/application/${app.id}/edit` : `/application/${app.id}`}
              className="card flex items-center justify-between gap-4 transition-all hover:border-brand-200 hover:shadow-md"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
                  <FileText className="h-6 w-6 text-brand-600" />
                </div>
                <div>
                  <p className="font-medium text-surface-800">
                    {t('applicant.dashboard.applicationLabel', { id: app.id.slice(0, 8) })}
                  </p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-surface-500">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDate(app.createdAt)}
                    </span>
                    {app.currentStep && (
                      <span>{t('applicant.dashboard.stepLabel', { step: app.currentStep })}</span>
                    )}
                  </div>
                </div>
              </div>
              <StatusBadge status={app.status} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
