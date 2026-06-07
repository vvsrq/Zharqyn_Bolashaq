import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { monitoringApi } from '@/api/monitoring';
import { PageLoader, Spinner } from '@/components/ui';
import type { AlertStatus, ComplianceStatus, MonitoringRecipient } from '@/types';
import {
  ALERT_SEVERITY_COLORS,
  ALERT_STATUS_COLORS,
  COMPLIANCE_STATUS_COLORS,
  MONITORING_STATUS_COLORS,
  formatDate,
  formatDateTime,
  formatNumber,
} from '@/utils/helpers';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';

type AlertDraft = {
  status: AlertStatus;
  actionNote: string;
};

const emptyPeriodForm = {
  periodCode: '',
  periodLabel: '',
  gpa: '',
  creditsCompleted: '',
  attendanceRate: '',
  complianceStatus: 'ON_TRACK' as ComplianceStatus,
  supportNote: '',
};

export function AdminMonitoringRecipientPage() {
  const { t } = useTranslation();
  const { applicationId } = useParams<{ applicationId: string }>();
  const [recipient, setRecipient] = useState<MonitoringRecipient | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [periodForm, setPeriodForm] = useState(emptyPeriodForm);
  const [alertDrafts, setAlertDrafts] = useState<Record<string, AlertDraft>>({});

  useEffect(() => {
    if (!applicationId) return;
    void loadRecipient(applicationId);
  }, [applicationId]);

  const sortedPeriods = useMemo(
    () =>
      [...(recipient?.periods || [])].sort((a, b) =>
        (b.reportedAt || '').localeCompare(a.reportedAt || '')
      ),
    [recipient]
  );

  const sortedAlerts = useMemo(
    () =>
      [...(recipient?.alerts || [])].sort((a, b) =>
        (b.triggeredAt || '').localeCompare(a.triggeredAt || '')
      ),
    [recipient]
  );

  const loadRecipient = async (id: string) => {
    setLoading(true);
    try {
      const { data } = await monitoringApi.getRecipient(id);
      setRecipient(data);
      setAlertDrafts(
        Object.fromEntries(
          data.alerts.map((alert) => [
            alert.id,
            {
              status: alert.status,
              actionNote: alert.actionNote || '',
            },
          ])
        )
      );
    } catch {
      toast.error(t('admin.recipient.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handlePeriodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicationId) return;

    setSavingPeriod(true);
    try {
      await monitoringApi.upsertAcademicPeriod(applicationId, {
        periodCode: periodForm.periodCode,
        periodLabel: periodForm.periodLabel,
        gpa: periodForm.gpa ? Number(periodForm.gpa) : undefined,
        creditsCompleted: periodForm.creditsCompleted ? Number(periodForm.creditsCompleted) : undefined,
        attendanceRate: periodForm.attendanceRate ? Number(periodForm.attendanceRate) : undefined,
        complianceStatus: periodForm.complianceStatus,
        supportNote: periodForm.supportNote.trim() || undefined,
      });
      toast.success(t('admin.recipient.periodSaved'));
      setPeriodForm(emptyPeriodForm);
      await loadRecipient(applicationId);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.recipient.periodError'));
    } finally {
      setSavingPeriod(false);
    }
  };

  const handleAlertDraftChange = (alertId: string, patch: Partial<AlertDraft>) => {
    setAlertDrafts((prev) => ({
      ...prev,
      [alertId]: {
        ...(prev[alertId] || { status: 'OPEN', actionNote: '' }),
        ...patch,
      },
    }));
  };

  const handleAlertSave = async (alertId: string) => {
    if (!applicationId) return;

    const draft = alertDrafts[alertId];
    if (!draft) return;

    setUpdatingAlertId(alertId);
    try {
      await monitoringApi.updateAlert(applicationId, alertId, {
        status: draft.status,
        actionNote: draft.actionNote.trim() || undefined,
      });
      toast.success(t('admin.recipient.alertUpdated'));
      await loadRecipient(applicationId);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('admin.recipient.alertError'));
    } finally {
      setUpdatingAlertId(null);
    }
  };

  if (loading || !recipient) return <PageLoader />;

  return (
    <div>
      <Link to="/admin/monitoring" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        {t('admin.recipient.back')}
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">{recipient.applicantName}</h1>
          <p className="mt-1 text-sm text-surface-500">
            {recipient.userEmail} • {recipient.institutionName} • {recipient.specialization}
          </p>
          <p className="mt-1 text-sm text-surface-500">
            {t('admin.recipient.grantPeriod', { label: recipient.grantPeriodLabel })}
            {recipient.grantStartDate ? t('admin.recipient.grantPeriodFrom', { date: formatDate(recipient.grantStartDate) }) : ''}
            {recipient.grantEndDate ? t('admin.recipient.grantPeriodTo', { date: formatDate(recipient.grantEndDate) }) : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${MONITORING_STATUS_COLORS[recipient.status]}`}>
            {t(`monitoring.${recipient.status}`)}
          </span>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COMPLIANCE_STATUS_COLORS[recipient.currentComplianceStatus]}`}>
            {t(`compliance.${recipient.currentComplianceStatus}`)}
          </span>
        </div>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">{t('admin.recipient.minGpa')}</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">{formatNumber(recipient.minimumGpa)}</p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">{t('admin.recipient.lastGpa')}</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">{formatNumber(recipient.latestRecordedGpa)}</p>
          <p className="mt-1 text-xs text-surface-400">{recipient.latestPeriodLabel || t('admin.recipient.lastGpaEmpty')}</p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">{t('admin.recipient.openAlerts')}</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">
            {recipient.alerts.filter((alert) => alert.status === 'OPEN').length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.recipient.academicPeriods')}</h3>
            {sortedPeriods.length > 0 ? (
              <div className="space-y-3">
                {sortedPeriods.map((period) => (
                  <div key={period.id} className="rounded-xl bg-surface-50 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-surface-800">{period.periodLabel}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${COMPLIANCE_STATUS_COLORS[period.complianceStatus || 'ON_TRACK']}`}>
                        {t(`compliance.${period.complianceStatus || 'ON_TRACK'}`)}
                      </span>
                    </div>
                    <div className="mt-2 grid gap-2 text-sm text-surface-600 sm:grid-cols-2">
                      <p>Код периода: <span className="font-mono">{period.periodCode}</span></p>
                      <p>GPA: <span className="font-semibold">{formatNumber(period.gpa)}</span></p>
                      <p>{t('admin.recipient.creditsPlaceholder')}: {period.creditsCompleted ?? '—'}</p>
                      <p>{t('admin.recipient.attendancePlaceholder')}: {formatNumber(period.attendanceRate)}%</p>
                      <p>{period.reportedBy || '—'}</p>
                      <p>{formatDateTime(period.reportedAt || null)}</p>
                    </div>
                    {period.supportNote && (
                      <p className="mt-3 whitespace-pre-wrap text-sm text-surface-600">{period.supportNote}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-surface-400">{t('admin.recipient.noPeriods')}</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.recipient.alerts')}</h3>
            {sortedAlerts.length > 0 ? (
              <div className="space-y-4">
                {sortedAlerts.map((alert) => {
                  const draft = alertDrafts[alert.id] || {
                    status: alert.status,
                    actionNote: alert.actionNote || '',
                  };

                  return (
                    <div key={alert.id} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ALERT_SEVERITY_COLORS[alert.severity]}`}>
                          {t(`alertSeverity.${alert.severity}`)}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ALERT_STATUS_COLORS[alert.status]}`}>
                          {t(`alertStatus.${alert.status}`)}
                        </span>
                      </div>
                      <p className="mt-3 font-semibold text-surface-800">{alert.title}</p>
                      <p className="mt-1 text-sm text-surface-600">{alert.message}</p>
                      <p className="mt-2 text-xs text-surface-500">
                        {t('admin.recipient.threshold', {
                          threshold: formatNumber(alert.thresholdValue),
                          observed: formatNumber(alert.observedValue),
                          date: formatDateTime(alert.triggeredAt),
                        })}
                      </p>

                      <div className="mt-4 grid gap-3 md:grid-cols-[180px_minmax(0,1fr)_auto]">
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            handleAlertDraftChange(alert.id, {
                              status: e.target.value as AlertStatus,
                            })
                          }
                          className="input-field"
                        >
                          <option value="OPEN">{t('alertStatus.OPEN')}</option>
                          <option value="ACKNOWLEDGED">{t('alertStatus.ACKNOWLEDGED')}</option>
                          <option value="RESOLVED">{t('alertStatus.RESOLVED')}</option>
                        </select>
                        <textarea
                          value={draft.actionNote}
                          onChange={(e) =>
                            handleAlertDraftChange(alert.id, {
                              actionNote: e.target.value,
                            })
                          }
                          className="input-field min-h-[92px] resize-y"
                          placeholder={t('admin.recipient.alertNotePlaceholder')}
                        />
                        <button
                          onClick={() => void handleAlertSave(alert.id)}
                          disabled={updatingAlertId === alert.id}
                          className="btn-primary h-fit"
                        >
                          {updatingAlertId === alert.id ? <Spinner /> : t('admin.recipient.save')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-surface-400">{t('admin.recipient.noAlerts')}</p>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="mb-4 font-display text-xl text-surface-800">{t('admin.recipient.addPeriod')}</h3>
          <form onSubmit={handlePeriodSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                value={periodForm.periodCode}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, periodCode: e.target.value }))}
                className="input-field"
                placeholder={t('admin.recipient.codePlaceholder')}
                required
              />
              <input
                type="text"
                value={periodForm.periodLabel}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, periodLabel: e.target.value }))}
                className="input-field"
                placeholder={t('admin.recipient.labelPlaceholder')}
                required
              />
              <input
                type="number"
                step="0.01"
                min="0"
                max="5"
                value={periodForm.gpa}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, gpa: e.target.value }))}
                className="input-field"
                placeholder={t('admin.recipient.gpaPlaceholder')}
              />
              <input
                type="number"
                min="0"
                max="500"
                value={periodForm.creditsCompleted}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, creditsCompleted: e.target.value }))}
                className="input-field"
                placeholder={t('admin.recipient.creditsPlaceholder')}
              />
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={periodForm.attendanceRate}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, attendanceRate: e.target.value }))}
                className="input-field"
                placeholder={t('admin.recipient.attendancePlaceholder')}
              />
              <select
                value={periodForm.complianceStatus}
                onChange={(e) =>
                  setPeriodForm((prev) => ({
                    ...prev,
                    complianceStatus: e.target.value as ComplianceStatus,
                  }))
                }
                className="input-field"
              >
                <option value="ON_TRACK">{t('compliance.ON_TRACK')}</option>
                <option value="WARNING">{t('compliance.WARNING')}</option>
                <option value="NON_COMPLIANT">{t('compliance.NON_COMPLIANT')}</option>
              </select>
            </div>

            <textarea
              value={periodForm.supportNote}
              onChange={(e) => setPeriodForm((prev) => ({ ...prev, supportNote: e.target.value }))}
              className="input-field min-h-[120px] resize-y"
              placeholder={t('admin.recipient.supportPlaceholder')}
            />

            <button type="submit" disabled={savingPeriod} className="btn-primary w-full">
              {savingPeriod ? <Spinner /> : (
                <>
                  <Save className="h-4 w-4" />
                  {t('admin.recipient.savePeriod')}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
