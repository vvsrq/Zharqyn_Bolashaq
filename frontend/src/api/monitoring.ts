import { api } from './client';
import type {
  ActivateMonitoringRecipientRequest,
  MonitoringDashboardSummary,
  MonitoringRecipient,
  MonitoringRecipientListItem,
  MonitoringRecipientsParams,
  UpdateMonitoringAlertRequest,
  UpsertAcademicPeriodRequest,
} from '@/types';

export const monitoringApi = {
  getDashboardSummary() {
    return api.get<MonitoringDashboardSummary>('/monitoring/dashboard/summary');
  },

  getRecipients(params?: MonitoringRecipientsParams) {
    return api.get<MonitoringRecipientListItem[]>('/monitoring/recipients', { params });
  },

  getRecipient(applicationId: string) {
    return api.get<MonitoringRecipient>(`/monitoring/applications/${applicationId}`);
  },

  activateRecipient(applicationId: string, data: ActivateMonitoringRecipientRequest) {
    return api.post<MonitoringRecipient>(`/monitoring/applications/${applicationId}/activate`, data);
  },

  upsertAcademicPeriod(applicationId: string, data: UpsertAcademicPeriodRequest) {
    return api.post<MonitoringRecipient['periods'][number]>(
      `/monitoring/applications/${applicationId}/periods`,
      data
    );
  },

  updateAlert(applicationId: string, alertId: string, data: UpdateMonitoringAlertRequest) {
    return api.patch<MonitoringRecipient['alerts'][number]>(
      `/monitoring/applications/${applicationId}/alerts/${alertId}`,
      data
    );
  },
};
