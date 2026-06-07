import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { Spinner } from '@/components/ui';
import { GraduationCap, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

export function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const [form, setForm] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    patronymic: '',
    iin: '',
  });

  const [errors, setErrors] = useState<{ iin?: boolean; confirmPassword?: boolean }>({});

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const updateField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));

    if (field === 'iin') {
      setErrors((prev) => ({ ...prev, iin: false }));
    }
    if (field === 'password' || field === 'confirmPassword') {
      setErrors((prev) => ({ ...prev, confirmPassword: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    let hasError = false;
    const newErrors: { iin?: boolean; confirmPassword?: boolean } = {};

    if (form.password !== form.confirmPassword) {
      toast.error(t('auth.register.passwordsMismatch'));
      newErrors.confirmPassword = true;
      hasError = true;
    }

    if (form.iin.length !== 12) {
      toast.error(t('auth.register.iinInvalid'));
      newErrors.iin = true;
      hasError = true;
    }

    if (hasError) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        firstName: form.firstName,
        lastName: form.lastName,
        patronymic: form.patronymic || undefined,
        iin: form.iin,
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('auth.register.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-surface-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-500/25">
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-display text-3xl text-surface-900">{t('auth.register.title')}</h1>
          <p className="mt-2 text-surface-500">{t('auth.register.subtitle')}</p>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-white p-8 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.firstName')} *</label>
                <input
                  type="text"
                  value={form.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                  className="input-field"
                  placeholder="Алмас"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.lastName')} *</label>
                <input
                  type="text"
                  value={form.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                  className="input-field"
                  placeholder="Нурланов"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.patronymic')}</label>
              <input
                type="text"
                value={form.patronymic}
                onChange={(e) => updateField('patronymic', e.target.value)}
                className="input-field"
                placeholder={t('auth.register.patronymicPlaceholder')}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.iin')} *</label>
              <input
                type="text"
                value={form.iin}
                onChange={(e) => updateField('iin', e.target.value.replace(/\D/g, '').slice(0, 12))}
                className={`input-field font-mono transition-colors ${
                  errors.iin ? '!border-red-500 !ring-1 !ring-red-500' : ''
                }`}
                placeholder="123456789012"
                maxLength={12}
                required
              />
              <p className={`mt-1 text-xs ${errors.iin ? 'text-red-500' : 'text-surface-400'}`}>
                {t('auth.register.iinHint', { count: form.iin.length })}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.email')} *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className="input-field"
                placeholder="your@email.com"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.password')} *</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => updateField('password', e.target.value)}
                  className="input-field pr-12"
                  placeholder={t('auth.register.passwordHint')}
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('auth.register.confirmPassword')} *</label>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                className={`input-field transition-colors ${
                  errors.confirmPassword ? '!border-red-500 !ring-1 !ring-red-500' : ''
                }`}
                placeholder={t('auth.register.confirmPasswordPlaceholder')}
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-3.5">
              {loading ? <Spinner /> : t('auth.register.submit')}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-surface-500">
            {t('auth.register.haveAccount')}{' '}
            <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
              {t('auth.register.signIn')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
