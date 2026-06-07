import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { Spinner } from '@/components/ui';
import { ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

export function VerifyOtpPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const { verifyOtp } = useAuth();

  const email = (location.state as any)?.email || '';
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await verifyOtp(email, otpCode);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('auth.otp.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-surface-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50">
            <ShieldCheck className="h-7 w-7 text-emerald-600" />
          </div>
          <h1 className="font-display text-3xl text-surface-900">{t('auth.otp.title')}</h1>
          <p className="mt-2 text-surface-500">
            {t('auth.otp.subtitle')}{' '}
            <span className="font-semibold text-surface-700">{email || t('auth.otp.fallbackTarget')}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-white p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700">{t('auth.otp.label')}</label>
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="input-field text-center font-mono text-2xl tracking-[0.5em]"
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>

            <button type="submit" disabled={loading || otpCode.length < 4} className="btn-primary w-full py-3.5">
              {loading ? <Spinner /> : t('auth.otp.submit')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
