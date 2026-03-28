import { api } from './client';
import type { ApplicationStatusResponse } from '@/types';

export const statusApi = {
  getApplicationStatus(id: string) {
    return api.get<ApplicationStatusResponse>(
      `/applications/${id}/status`
    );
  },

  getPublicApplicationStatus(iin: string) {
    return api.get<ApplicationStatusResponse>(
      '/public/application-status',
      { params: { iin } }
    );
  },
};
