import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi } from '@/api/auth';
import { Spinner } from '@/components/ui';
import { KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'confirm'>('email');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.requestPasswordOtp(email);
      toast.success(t('auth.forgot.otpSent'));
      setStep('confirm');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('auth.forgot.sendError'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.confirmPasswordReset({ email, otpCode, newPassword });
      toast.success(t('auth.forgot.passwordChanged'));
      navigate('/login');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('auth.forgot.changeError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-surface-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50">
            <KeyRound className="h-7 w-7 text-amber-600" />
          </div>
          <h1 className="font-display text-3xl text-surface-900">{t('auth.forgot.title')}</h1>
          <p className="mt-2 text-surface-500">
            {step === 'email' ? t('auth.forgot.stepEmail') : t('auth.forgot.stepConfirm')}
          </p>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-white p-8 shadow-sm">
          {step === 'email' ? (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-surface-700">{t('auth.forgot.email')}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field"
                  placeholder="your@email.com"
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
                {loading ? <Spinner /> : t('auth.forgot.sendOtp')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirm} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-surface-700">{t('auth.forgot.otp')}</label>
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
                <label className="mb-2 block text-sm font-medium text-surface-700">{t('auth.forgot.newPassword')}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                  placeholder={t('auth.register.passwordHint')}
                  minLength={8}
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
                {loading ? <Spinner /> : t('auth.forgot.submit')}
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="text-sm text-brand-600 hover:text-brand-700">
              {t('auth.forgot.backToLogin')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
