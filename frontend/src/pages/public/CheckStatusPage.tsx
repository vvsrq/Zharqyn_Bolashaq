import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { statusApi } from '@/api/status';
import { StatusBadge, Spinner } from '@/components/ui';
import type { ApplicationStatusResponse } from '@/types';
import { Search } from 'lucide-react';
import { formatDateTime } from '@/utils/helpers';
import toast from 'react-hot-toast';

export function CheckStatusPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialIin = searchParams.get('iin') || '';
  const [iin, setIin] = useState(initialIin);
  const [result, setResult] = useState<ApplicationStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (initialIin.length === 12) {
      handleSearch(initialIin);
    }
  }, []);

  const handleSearch = async (searchIin?: string) => {
    const iinToSearch = searchIin || iin;
    if (iinToSearch.length !== 12) {
      toast.error(t('checkStatus.iinInvalid'));
      return;
    }
    setLoading(true);
    setSearched(true);
    try {
      const { data } = await statusApi.getPublicApplicationStatus(iinToSearch);
      setResult(data);
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="mb-10 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50">
          <Search className="h-8 w-8 text-brand-600" />
        </div>
        <h1 className="font-display text-3xl text-surface-900 md:text-4xl">
          {t('checkStatus.title')}
        </h1>
        <p className="mt-3 text-surface-500">{t('checkStatus.subtitle')}</p>
      </div>

      <div className="rounded-2xl border border-surface-200 bg-white p-8 shadow-sm">
        <div className="flex gap-3">
          <input
            type="text"
            value={iin}
            onChange={(e) => setIin(e.target.value.replace(/\D/g, '').slice(0, 12))}
            placeholder={t('checkStatus.placeholder')}
            className="input-field flex-1 font-mono"
            maxLength={12}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button onClick={() => handleSearch()} disabled={loading || iin.length !== 12} className="btn-primary">
            {loading ? <Spinner /> : t('checkStatus.submit')}
          </button>
        </div>

        {searched && !loading && (
          <div className="mt-8">
            {result ? (
              <div className="rounded-xl border border-surface-200 bg-surface-50 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-surface-500">{t('checkStatus.applicationLabel')}</p>
                    <p className="font-mono text-lg font-semibold text-surface-800">
                      #{result.id.slice(0, 8)}
                    </p>
                  </div>
                  <StatusBadge status={result.status} />
                </div>
                {result.submittedAt && (
                  <p className="mt-4 text-sm text-surface-500">
                    {t('checkStatus.submittedAt', { date: formatDateTime(result.submittedAt) })}
                  </p>
                )}
                {result.comment && (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-800">{t('checkStatus.commentLabel')}</p>
                    <p className="mt-1 text-sm text-amber-700">{result.comment}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-surface-50 p-8 text-center">
                <p className="text-surface-500">{t('checkStatus.notFound')}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
