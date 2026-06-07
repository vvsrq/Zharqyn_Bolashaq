import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/admin';
import { StatusBadge, Spinner, Pagination } from '@/components/ui';
import type { AdminApplicationListItem, ApplicationStatus, PaginatedResponse } from '@/types';
import { Search, Filter, Eye, Activity } from 'lucide-react';
import { formatDate } from '@/utils/helpers';
import toast from 'react-hot-toast';

const ALL_STATUSES: ApplicationStatus[] = [
  'DRAFT', 'SUBMITTED', 'ENT_VERIFIED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WAITING_DOCUMENTS',
];

export function AdminApplicationsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<PaginatedResponse<AdminApplicationListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ApplicationStatus | ''>('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    loadData();
  }, [page, status]);

  const loadData = async () => {
    setLoading(true);
    try {
      const { data: res } = await adminApi.getApplications({
        search: search || undefined,
        status: status || undefined,
        page,
        limit: 15,
      });
      setData(res);
    } catch {
      toast.error(t('admin.applications.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    loadData();
  };

  return (
    <div>
      <div className="mb-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-3xl text-surface-900">{t('admin.applications.title')}</h1>
            <p className="mt-1 text-surface-500">{t('admin.applications.subtitle')}</p>
          </div>
          <Link to="/admin/monitoring" className="btn-secondary">
            <Activity className="h-4 w-4" />
            {t('admin.applications.monitoring')}
          </Link>
        </div>
      </div>

      <div className="mb-6 rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
        <form onSubmit={handleSearch} className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('admin.applications.searchPlaceholder')}
                className="input-field pl-10"
              />
            </div>
          </div>
          <div className="w-full sm:w-52">
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value as ApplicationStatus); setPage(0); }}
              className="input-field"
            >
              <option value="">{t('admin.applications.allStatuses')}</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{t(`status.${s}`)}</option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">
            <Filter className="h-4 w-4" />
            {t('admin.applications.filter')}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="py-16 text-center"><Spinner className="mx-auto h-10 w-10 text-brand-600" /></div>
      ) : data && data.content.length > 0 ? (
        <>
          <div className="overflow-hidden rounded-2xl border border-surface-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-200 bg-surface-50">
                    <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.applications.colApplicant')}</th>
                    <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.applications.colIin')}</th>
                    <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.applications.colEnt')}</th>
                    <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.applications.colDate')}</th>
                    <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.applications.colStatus')}</th>
                    <th className="px-5 py-4 text-right font-semibold text-surface-600">{t('admin.applications.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((app) => (
                    <tr key={app.id} className="border-b border-surface-100 transition-colors hover:bg-surface-50">
                      <td className="px-5 py-4 font-medium text-surface-800">{app.applicantName}</td>
                      <td className="px-5 py-4 font-mono text-surface-600">{app.iin}</td>
                      <td className="px-5 py-4 text-surface-600">{app.entScore}/140</td>
                      <td className="px-5 py-4 text-surface-500">{formatDate(app.createdAt)}</td>
                      <td className="px-5 py-4"><StatusBadge status={app.status} /></td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`/admin/applications/${app.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {t('admin.applications.details')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
        </>
      ) : (
        <div className="rounded-2xl bg-surface-50 py-16 text-center">
          <p className="text-surface-500">{t('admin.applications.empty')}</p>
        </div>
      )}
    </div>
  );
}
