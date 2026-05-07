import { api } from './client';
import type {
  Application,
  ApplicationListItem,
  PersonalData,
  Education,
  Preference,
  Achievement,
} from '@/types';

export const applicationsApi = {
  createDraft() {
    return api.post<Application>('/applications');
  },

  getMyApplications() {
    return api.get<ApplicationListItem[]>('/applications/me');
  },

  getApplicationById(id: string) {
    return api.get<Application>(`/applications/${id}`);
  },

  updatePersonalData(id: string, data: PersonalData) {
    return api.patch<Application>(`/applications/${id}/personal`, data);
  },

  updateEducation(id: string, data: Education) {
    return api.patch<Application>(`/applications/${id}/education`, data);
  },

  updatePreferences(id: string, data: { preferences: Preference[] }) {
    return api.patch<Application>(`/applications/${id}/preferences`, data);
  },

  updateAchievements(id: string, data: { achievements: Achievement[] }) {
    return api.patch<Application>(`/applications/${id}/achievements`, data);
  },

  updateNarrative(id: string, data: { essay?: string; motivationLetter?: string }) {
    return api.patch<Application>(`/applications/${id}/narrative`, data);
  },

  submitApplication(id: string) {
    return api.post<Application>(`/applications/${id}/submit`);
  },
  
  createFromCareer(sessionId: string) {
    return api.post<Application>('/applications/from-career', { sessionId });
  },

  getApplicationHistory(id: string) {
    return api.get<any[]>(`/applications/${id}/history`); // Типизируем позже в Задаче F
  },
};
