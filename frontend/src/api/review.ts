import { api } from './client';
import type {
  AssignReviewerPayload,
  ReviewApplicationListItem,
  ReviewAssessmentDetail,
  ReviewAssessmentRequestPayload,
  ReviewAssignmentDetail,
  ReviewDecisionRequestPayload,
  ReviewWorkspace,
  StatusMessageResponse,
} from '@/types';

export const reviewApi = {
  getMyAssignments() {
    return api.get<ReviewApplicationListItem[]>('/reviews/assignments/me');
  },

  getWorkspace(applicationId: string) {
    return api.get<ReviewWorkspace>(`/reviews/applications/${applicationId}`);
  },

  refreshAiAnalysis(applicationId: string) {
    return api.post<ReviewWorkspace>(
      `/reviews/applications/${applicationId}/ai-analysis/refresh`
    );
  },

  assignReviewer(applicationId: string, data: AssignReviewerPayload) {
    return api.post<ReviewAssignmentDetail>(`/reviews/applications/${applicationId}/assign`, data);
  },

  saveAssessment(applicationId: string, data: ReviewAssessmentRequestPayload) {
    return api.put<ReviewAssessmentDetail>(`/reviews/applications/${applicationId}/assessment`, data);
  },

  finalizeDecision(applicationId: string, data: ReviewDecisionRequestPayload) {
    return api.post<StatusMessageResponse>(`/reviews/applications/${applicationId}/decision`, data);
  },

  takeNext(filters?: any) {
    return api.post<{ applicationId: string }>('/reviews/queue/take-next', filters);
  },
};
