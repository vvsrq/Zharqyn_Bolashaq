import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { monitoringApi } from '@/api/monitoring';
import { EmptyState, Spinner } from '@/components/ui';
import type {
  ComplianceStatus,
  MonitoringDashboardSummary,
  MonitoringRecipientListItem,
  RecipientMonitoringStatus,
} from '@/types';
import {
  COMPLIANCE_STATUS_COLORS,
  MONITORING_STATUS_COLORS,
  cn,
  formatDate,
  formatNumber,
} from '@/utils/helpers';
import { Activity, AlertTriangle, BarChart3, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

export function AdminMonitoringDashboardPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState<MonitoringDashboardSummary | null>(null);
  const [recipients, setRecipients] = useState<MonitoringRecipientListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<RecipientMonitoringStatus | ''>('');
  const [complianceStatus, setComplianceStatus] = useState<ComplianceStatus | ''>('');

  useEffect(() => {
    void loadData();
  }, [status, complianceStatus]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [summaryRes, recipientsRes] = await Promise.all([
        monitoringApi.getDashboardSummary(),
        monitoringApi.getRecipients({
          status: status || undefined,
          complianceStatus: complianceStatus || undefined,
        }),
      ]);
      setSummary(summaryRes.data);
      setRecipients(recipientsRes.data);
    } catch {
      toast.error(t('admin.monitoring.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const summaryCards = summary
    ? [
        { label: t('admin.monitoring.active'), value: summary.activeRecipients, tone: 'bg-emerald-50 text-emerald-900' },
        { label: t('admin.monitoring.openAlerts'), value: summary.openAlerts, tone: 'bg-amber-50 text-amber-900' },
        { label: t('admin.monitoring.criticalAlerts'), value: summary.criticalOpenAlerts, tone: 'bg-red-50 text-red-900' },
        { label: t('admin.monitoring.onTrack'), value: summary.onTrackRecipients, tone: 'bg-cyan-50 text-cyan-900' },
      ]
    : [];

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">{t('admin.monitoring.title')}</h1>
          <p className="mt-1 text-surface-500">{t('admin.monitoring.subtitle')}</p>
        </div>
        <Link to="/admin" className="btn-secondary">
          {t('admin.monitoring.toApplications')}
        </Link>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <div key={card.label} className={cn('rounded-2xl border border-transparent p-5 shadow-sm', card.tone)}>
            <p className="text-sm font-medium">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6 rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 md:grid-cols-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as RecipientMonitoringStatus)}
            className="input-field"
          >
            <option value="">{t('admin.monitoring.allMonitoring')}</option>
            {(['ACTIVE', 'ON_HOLD', 'COMPLETED', 'TERMINATED'] as RecipientMonitoringStatus[]).map((item) => (
              <option key={item} value={item}>
                {t(`monitoring.${item}`)}
              </option>
            ))}
          </select>

          <select
            value={complianceStatus}
            onChange={(e) => setComplianceStatus(e.target.value as ComplianceStatus)}
            className="input-field"
          >
            <option value="">{t('admin.monitoring.allCompliance')}</option>
            {(['ON_TRACK', 'WARNING', 'NON_COMPLIANT'] as ComplianceStatus[]).map((item) => (
              <option key={item} value={item}>
                {t(`compliance.${item}`)}
              </option>
            ))}
          </select>

          <button onClick={() => void loadData()} className="btn-primary">
            <BarChart3 className="h-4 w-4" />
            {t('admin.monitoring.refresh')}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center">
          <Spinner className="mx-auto h-10 w-10 text-brand-600" />
        </div>
      ) : recipients.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-12 w-12" />}
          title={t('admin.monitoring.emptyTitle')}
          description={t('admin.monitoring.emptyDesc')}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-200 bg-surface-50">
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.monitoring.colRecipient')}</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.monitoring.colProgram')}</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.monitoring.colStatuses')}</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.monitoring.colGpa')}</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">{t('admin.monitoring.colAlerts')}</th>
                  <th className="px-5 py-4 text-right font-semibold text-surface-600">{t('admin.monitoring.colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {recipients.map((recipient) => (
                  <tr key={recipient.id} className="border-b border-surface-100 hover:bg-surface-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-surface-800">{recipient.applicantName}</p>
                      <p className="text-xs text-surface-500">{recipient.userEmail}</p>
                      <p className="text-xs text-surface-400">{t('admin.monitoring.activatedAt', { date: formatDate(recipient.activatedAt) })}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-surface-700">{recipient.institutionName}</p>
                      <p className="text-xs text-surface-500">{recipient.specialization}</p>
                      <p className="text-xs text-surface-400">{recipient.grantPeriodLabel}</p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            MONITORING_STATUS_COLORS[recipient.status]
                          }`}
                        >
                          {t(`monitoring.${recipient.status}`)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            COMPLIANCE_STATUS_COLORS[recipient.currentComplianceStatus]
                          }`}
                        >
                          {t(`compliance.${recipient.currentComplianceStatus}`)}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-surface-800">{formatNumber(recipient.latestRecordedGpa)}</p>
                      <p className="text-xs text-surface-500">{recipient.latestPeriodLabel || t('admin.monitoring.noPeriod')}</p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {recipient.openAlerts}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/admin/monitoring/${recipient.applicationId}`}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {t('admin.monitoring.open')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
