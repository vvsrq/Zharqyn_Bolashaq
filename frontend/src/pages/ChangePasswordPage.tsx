import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { useAuthStore } from '@/store/authStore';
import { Spinner } from '@/components/ui';
import { ArrowLeft, KeyRound, Mail } from 'lucide-react';
import toast from 'react-hot-toast';

export function ChangePasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const email = user?.email || '';
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async () => {
    if (!email) {
      toast.error(t('changePassword.emailNotSet'));
      return;
    }
    setLoading(true);
    try {
      await authApi.requestPasswordOtp(email);
      toast.success(t('changePassword.otpSent', { email }));
      setStep('confirm');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('changePassword.sendError'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.confirmPasswordReset({ email, otpCode, newPassword });
      toast.success(t('changePassword.success'));
      navigate('/profile');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('changePassword.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <Link to="/profile" className="btn-ghost mb-6 inline-flex text-surface-500">
        <ArrowLeft className="h-4 w-4" /> {t('changePassword.back')}
      </Link>

      <div className="rounded-2xl border border-surface-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
            <KeyRound className="h-6 w-6 text-amber-600" />
          </div>
          <div>
            <h1 className="font-display text-2xl text-surface-900">{t('changePassword.title')}</h1>
            <p className="mt-1 text-sm text-surface-500">
              {step === 'request'
                ? t('changePassword.stepRequest')
                : t('changePassword.stepConfirm', { email })}
            </p>
          </div>
        </div>

        {step === 'request' ? (
          <div className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700">{t('changePassword.email')}</label>
              <div className="flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-4 py-3 text-sm text-surface-700">
                <Mail className="h-4 w-4 text-surface-400" />
                <span>{email || '—'}</span>
              </div>
            </div>
            <button
              onClick={handleRequestOtp}
              disabled={loading || !email}
              className="btn-primary w-full py-3.5"
            >
              {loading ? <Spinner /> : t('changePassword.sendOtp')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700">{t('changePassword.otp')}</label>
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="input-field font-mono text-center text-xl tracking-widest"
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-surface-700">{t('changePassword.newPassword')}</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
                placeholder={t('changePassword.newPasswordPlaceholder')}
                minLength={8}
                required
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setStep('request'); setOtpCode(''); setNewPassword(''); }}
                className="btn-secondary flex-1"
                disabled={loading}
              >
                {t('changePassword.backStep')}
              </button>
              <button type="submit" disabled={loading} className="btn-primary flex-1 py-3.5">
                {loading ? <Spinner /> : t('changePassword.submit')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
