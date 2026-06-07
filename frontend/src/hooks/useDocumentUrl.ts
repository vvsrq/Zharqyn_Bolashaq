import { useEffect, useState } from 'react';
import { documentsApi } from '@/api/documents';

export function useDocumentUrl(
  applicationId: string | undefined,
  documentId: string | undefined,
  enabled: boolean = true
) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !applicationId || !documentId) {
      setUrl(null);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const loadDocument = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data: blob } = await documentsApi.downloadDocument(
          applicationId,
          documentId
        );
        
        if (isMounted) {
          const blobUrl = URL.createObjectURL(blob);
          setUrl(blobUrl);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Ошибка загрузки документа');
          setUrl(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadDocument();

    return () => {
      isMounted = false;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [applicationId, documentId, enabled]);

  return { url, loading, error };
}
