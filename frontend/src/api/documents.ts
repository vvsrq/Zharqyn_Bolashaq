import { api } from './client';
import type {
  ApplicationDocument,
  AddDocumentRequest,
  DocumentVerificationStatus,
  StatusMessageResponse,
} from '@/types';

export const documentsApi = {
  getDocuments(applicationId: string) {
    return api.get<ApplicationDocument[]>(
      `/applications/${applicationId}/documents`
    );
  },

  addDocument(applicationId: string, data: AddDocumentRequest) {
    return api.post<ApplicationDocument>(
      `/applications/${applicationId}/documents`,
      data
    );
  },

  uploadDocument(
    applicationId: string,
    type: string,
    file: File,
    achievementId?: string
  ) {
    const formData = new FormData();
    formData.append('type', type);
    formData.append('file', file);
    if (achievementId) {
      formData.append('achievementId', achievementId);
    }

    return api.post<ApplicationDocument>(
      `/applications/${applicationId}/documents`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
  },

  deleteDocument(applicationId: string, documentId: string) {
    return api.delete<StatusMessageResponse>(
      `/applications/${applicationId}/documents/${documentId}`
    );
  },

  downloadDocument(applicationId: string, documentId: string) {
    return api.get<Blob>(
      `/applications/${applicationId}/documents/${documentId}/download`,
      {
        responseType: 'blob',
      }
    );
  },

  verifyDocument(
    applicationId: string,
    documentId: string,
    data: { status: DocumentVerificationStatus; reviewComment?: string }
  ) {
    return api.patch<ApplicationDocument>(
      `/applications/${applicationId}/documents/${documentId}/verification`,
      data
    );
  },
};
