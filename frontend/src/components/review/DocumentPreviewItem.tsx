import { useTranslation } from 'react-i18next';
import { DOCUMENT_VERIFICATION_COLORS } from '@/utils/helpers';
import type { ReviewWorkspace } from '@/types';
import { Download } from 'lucide-react';

interface DocumentPreviewItemProps {
  doc: ReviewWorkspace['documents'][0];
  applicationId: string;
  onApprove: (docId: string) => void;
  onReject: (docId: string, comment: string) => void;
}

export function DocumentPreviewItem({
  doc,
  applicationId,
  onApprove,
  onReject,
}: DocumentPreviewItemProps) {
  const { t } = useTranslation();

  const handleReject = () => {
    const comment = prompt(t('reviewer.doc.rejectReason'));
    if (comment) {
      onReject(doc.id, comment);
    }
  };

  const handleDownload = async () => {
    try {
      const response = await fetch(
        `/api/v1/applications/${applicationId}/documents/${doc.id}/download`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
          },
        }
      );
      if (!response.ok) throw new Error('Download failed');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  return (
    <div className="card border-brand-100">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="font-medium text-sm">{t(`documentType.${doc.type}`, { defaultValue: doc.type })}</p>
          <p className="text-xs text-surface-500 mt-1">{doc.fileName}</p>
        </div>
        <button
          onClick={handleDownload}
          className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 px-3 py-2 rounded-lg hover:bg-brand-50 transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          {t('reviewer.doc.download')}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => onApprove(doc.id)}
          className="btn-primary py-2 px-3 text-xs flex-1 bg-emerald-600 hover:bg-emerald-700"
        >
          {t('reviewer.doc.approve')}
        </button>
        <button
          onClick={handleReject}
          className="btn-danger py-2 px-3 text-xs flex-1"
        >
          {t('reviewer.doc.reject')}
        </button>
      </div>
      <p className="text-xs text-center mt-3 font-medium">
        {t('reviewer.doc.statusLabel')}{' '}
        <span
          className={DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']}
        >
          {t(`documentVerification.${doc.verificationStatus || 'PENDING'}`)}
        </span>
      </p>
    </div>
  );
}
