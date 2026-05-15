import { api } from './client';
import type {
  AdminApplicationListItem,
  AdminApplicationsParams,
  AdminAnalyticsResponse,
  AiAssistResponse,
  Application,
  ApplicationStatus,
  ChatDetail,
  ChatSummary,
  StatusMessageResponse,
  AssignRoleRequest,
  PaginatedResponse,
} from '@/types';

export const adminApi = {
  getApplications(params?: AdminApplicationsParams) {
    return api.get<PaginatedResponse<AdminApplicationListItem>>(
      '/admin/applications',
      { params }
    );
  },

  getApplicationDetails(id: string) {
    return api.get<Application>(`/admin/applications/${id}`);
  },

  updateApplicationStatus(id: string, status: ApplicationStatus) {
    return api.patch<StatusMessageResponse>(
      `/admin/applications/${id}/status`,
      { status }
    );
  },

  addApplicationComment(id: string, comment: string) {
    return api.post<StatusMessageResponse>(
      `/admin/applications/${id}/comment`,
      { comment }
    );
  },

  assignUserRole(data: AssignRoleRequest) {
    return api.post<StatusMessageResponse>('/admin/users/role', data);
  },

  aiAssist(query: string, conversationId?: string) {
    return api.post<AiAssistResponse>('/admin/ai/chat', {
      query,
      conversation_id: conversationId ?? null,
    });
  },

  listChats() {
    return api.get<ChatSummary[]>('/admin/ai/chats');
  },

  getChat(conversationId: string) {
    return api.get<ChatDetail>(`/admin/ai/chats/${conversationId}`);
  },

  deleteChat(conversationId: string) {
    return api.delete<void>(`/admin/ai/chats/${conversationId}`);
  },

  getAnalytics() {
    return api.get<AdminAnalyticsResponse>('/admin/analytics');
  },
};
