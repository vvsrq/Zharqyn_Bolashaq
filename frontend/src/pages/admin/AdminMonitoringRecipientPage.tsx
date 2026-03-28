import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { monitoringApi } from '@/api/monitoring';
import { PageLoader, Spinner } from '@/components/ui';
import type { AlertStatus, ComplianceStatus, MonitoringRecipient } from '@/types';
import {
  ALERT_SEVERITY_COLORS,
  ALERT_SEVERITY_LABELS,
  ALERT_STATUS_COLORS,
  ALERT_STATUS_LABELS,
  COMPLIANCE_STATUS_COLORS,
  COMPLIANCE_STATUS_LABELS,
  MONITORING_STATUS_COLORS,
  MONITORING_STATUS_LABELS,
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
  const { applicationId } = useParams<{ applicationId: string }>();
  const [recipient, setRecipient] = useState<MonitoringRecipient | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [periodForm, setPeriodForm] = useState(emptyPeriodForm);
  const [alertDrafts, setAlertDrafts] = useState<Record<string, AlertDraft>>({});

  useEffect(() => {
    if (!applicationId) {
      return;
    }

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
      toast.error('Не удалось загрузить карточку мониторинга');
    } finally {
      setLoading(false);
    }
  };

  const handlePeriodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicationId) {
      return;
    }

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
      toast.success('Академический период сохранён');
      setPeriodForm(emptyPeriodForm);
      await loadRecipient(applicationId);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось сохранить период');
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
    if (!applicationId) {
      return;
    }

    const draft = alertDrafts[alertId];
    if (!draft) {
      return;
    }

    setUpdatingAlertId(alertId);
    try {
      await monitoringApi.updateAlert(applicationId, alertId, {
        status: draft.status,
        actionNote: draft.actionNote.trim() || undefined,
      });
      toast.success('Статус алерта обновлён');
      await loadRecipient(applicationId);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось обновить алерт');
    } finally {
      setUpdatingAlertId(null);
    }
  };

  if (loading || !recipient) {
    return <PageLoader />;
  }

  return (
    <div>
      <Link to="/admin/monitoring" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" />
        Назад к мониторингу
      </Link>

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">{recipient.applicantName}</h1>
          <p className="mt-1 text-sm text-surface-500">
            {recipient.userEmail} • {recipient.institutionName} • {recipient.specialization}
          </p>
          <p className="mt-1 text-sm text-surface-500">
            Период гранта: {recipient.grantPeriodLabel}
            {recipient.grantStartDate ? ` • c ${formatDate(recipient.grantStartDate)}` : ''}
            {recipient.grantEndDate ? ` по ${formatDate(recipient.grantEndDate)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${MONITORING_STATUS_COLORS[recipient.status]}`}>
            {MONITORING_STATUS_LABELS[recipient.status]}
          </span>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${COMPLIANCE_STATUS_COLORS[recipient.currentComplianceStatus]}`}>
            {COMPLIANCE_STATUS_LABELS[recipient.currentComplianceStatus]}
          </span>
        </div>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">Минимальный GPA</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">{formatNumber(recipient.minimumGpa)}</p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">Последний GPA</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">{formatNumber(recipient.latestRecordedGpa)}</p>
          <p className="mt-1 text-xs text-surface-400">{recipient.latestPeriodLabel || 'Пока без периода'}</p>
        </div>
        <div className="rounded-2xl border border-surface-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-surface-500">Открытые алерты</p>
          <p className="mt-2 text-3xl font-semibold text-surface-900">
            {recipient.alerts.filter((alert) => alert.status === 'OPEN').length}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Academic periods</h3>
            {sortedPeriods.length > 0 ? (
              <div className="space-y-3">
                {sortedPeriods.map((period) => (
                  <div key={period.id} className="rounded-xl bg-surface-50 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-surface-800">{period.periodLabel}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${COMPLIANCE_STATUS_COLORS[period.complianceStatus || 'ON_TRACK']}`}>
                        {COMPLIANCE_STATUS_LABELS[period.complianceStatus || 'ON_TRACK']}
                      </span>
                    </div>
                    <div className="mt-2 grid gap-2 text-sm text-surface-600 sm:grid-cols-2">
                      <p>Код периода: <span className="font-mono">{period.periodCode}</span></p>
                      <p>GPA: <span className="font-semibold">{formatNumber(period.gpa)}</span></p>
                      <p>Кредиты: {period.creditsCompleted ?? '—'}</p>
                      <p>Посещаемость: {formatNumber(period.attendanceRate)}%</p>
                      <p>Сообщил: {period.reportedBy || '—'}</p>
                      <p>Дата: {formatDateTime(period.reportedAt || null)}</p>
                    </div>
                    {period.supportNote && (
                      <p className="mt-3 whitespace-pre-wrap text-sm text-surface-600">{period.supportNote}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-surface-400">Academic periods пока не добавлены</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-4 font-display text-xl text-surface-800">Monitoring alerts</h3>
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
                          {ALERT_SEVERITY_LABELS[alert.severity]}
                        </span>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ALERT_STATUS_COLORS[alert.status]}`}>
                          {ALERT_STATUS_LABELS[alert.status]}
                        </span>
                      </div>
                      <p className="mt-3 font-semibold text-surface-800">{alert.title}</p>
                      <p className="mt-1 text-sm text-surface-600">{alert.message}</p>
                      <p className="mt-2 text-xs text-surface-500">
                        Threshold: {formatNumber(alert.thresholdValue)} • Observed: {formatNumber(alert.observedValue)} • Triggered:{' '}
                        {formatDateTime(alert.triggeredAt)}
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
                          <option value="OPEN">Открыт</option>
                          <option value="ACKNOWLEDGED">В работе</option>
                          <option value="RESOLVED">Закрыт</option>
                        </select>
                        <textarea
                          value={draft.actionNote}
                          onChange={(e) =>
                            handleAlertDraftChange(alert.id, {
                              actionNote: e.target.value,
                            })
                          }
                          className="input-field min-h-[92px] resize-y"
                          placeholder="Комментарий к обработке алерта"
                        />
                        <button
                          onClick={() => void handleAlertSave(alert.id)}
                          disabled={updatingAlertId === alert.id}
                          className="btn-primary h-fit"
                        >
                          {updatingAlertId === alert.id ? <Spinner /> : 'Сохранить'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-surface-400">Алертов пока нет</p>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="mb-4 font-display text-xl text-surface-800">Добавить academic period</h3>
          <form onSubmit={handlePeriodSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                value={periodForm.periodCode}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, periodCode: e.target.value }))}
                className="input-field"
                placeholder="Код периода, например 2025-FALL"
                required
              />
              <input
                type="text"
                value={periodForm.periodLabel}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, periodLabel: e.target.value }))}
                className="input-field"
                placeholder="Осень 2025"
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
                placeholder="GPA"
              />
              <input
                type="number"
                min="0"
                max="500"
                value={periodForm.creditsCompleted}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, creditsCompleted: e.target.value }))}
                className="input-field"
                placeholder="Кредиты"
              />
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={periodForm.attendanceRate}
                onChange={(e) => setPeriodForm((prev) => ({ ...prev, attendanceRate: e.target.value }))}
                className="input-field"
                placeholder="Посещаемость %"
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
                <option value="ON_TRACK">В норме</option>
                <option value="WARNING">Есть риски</option>
                <option value="NON_COMPLIANT">Не соответствует</option>
              </select>
            </div>

            <textarea
              value={periodForm.supportNote}
              onChange={(e) => setPeriodForm((prev) => ({ ...prev, supportNote: e.target.value }))}
              className="input-field min-h-[120px] resize-y"
              placeholder="Комментарий по периоду, поддержка, риски, follow-up"
            />

            <button type="submit" disabled={savingPeriod} className="btn-primary w-full">
              {savingPeriod ? <Spinner /> : (
                <>
                  <Save className="h-4 w-4" />
                  Сохранить период
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
