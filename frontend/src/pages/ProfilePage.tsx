import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, User as UserIcon, Shield, IdCard, LayoutDashboard, KeyRound, LogOut, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '@/api/auth';
import { telegramApi } from '@/api/telegram';
import { useAuthStore } from '@/store/authStore';
import { useAuth } from '@/hooks/useAuth';
import { Spinner } from '@/components/ui';
import { getHomeRoute, hasRole } from '@/utils/auth';
import type { User } from '@/types';

export function ProfilePage() {
  const { t } = useTranslation();
  const { user: storedUser, setUser } = useAuthStore();
  const { logout } = useAuth();
  const [user, setLocalUser] = useState<User | null>(storedUser);
  const [loading, setLoading] = useState(!storedUser);
  const [linkingTg, setLinkingTg] = useState(false);

  const isAdmin = user ? hasRole(user, 'ADMIN') : false;
  const isReviewer = user ? hasRole(user, 'REVIEWER') : false;

  const roleLabel = (role: string) => {
    switch (role) {
      case 'ROLE_ADMIN':
        return t('profile.roleAdmin');
      case 'ROLE_REVIEWER':
        return t('profile.roleReviewer');
      case 'ROLE_USER':
        return t('profile.roleUser');
      default:
        return role;
    }
  };

  const handleTelegramLink = async () => {
    if (isAdmin || isReviewer) {
      toast.error(t('profile.tgUnavailable'));
      return;
    }

    setLinkingTg(true);
    try {
      const { data } = await telegramApi.issueLink();
      window.open(data.deepLinkUrl, '_blank', 'noopener,noreferrer');
      toast.success(t('profile.tgOpening'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('profile.tgError'));
    } finally {
      setLinkingTg(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await authApi.getMe();
        if (!cancelled) {
          setLocalUser((prev) => ({ ...(prev || {} as User), ...data }));
          setUser({ ...(storedUser || {} as User), ...data });
        }
      } catch {
        // оставляем то, что есть в сторе
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading && !user) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-surface-500">
        {t('profile.loadError')}
      </div>
    );
  }

  const initials = `${user.firstName?.[0] || ''}${user.lastName?.[0] || ''}`.toUpperCase() || '?';
  const rolesToShow = (user.roles && user.roles.length > 0)
    ? user.roles
    : user.role
      ? [`ROLE_${user.role}`]
      : ['ROLE_USER'];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col gap-6 rounded-3xl border border-surface-200 bg-white p-8 shadow-sm sm:flex-row sm:items-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-display text-2xl text-white shadow-lg shadow-brand-500/30">
          {initials}
        </div>
        <div className="flex-1">
          <h1 className="font-display text-3xl text-surface-900">
            {user.firstName} {user.lastName}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-surface-500">
            <Mail className="h-4 w-4" /> {user.email}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {rolesToShow.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700"
              >
                <Shield className="h-3 w-3" />
                {roleLabel(r)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-surface-200 bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-surface-500">
            <UserIcon className="h-4 w-4" /> {t('profile.personalData')}
          </h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-surface-500">{t('profile.firstName')}</dt>
              <dd className="text-surface-900">{user.firstName || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-surface-500">{t('profile.lastName')}</dt>
              <dd className="text-surface-900">{user.lastName || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-surface-500 flex items-center gap-1">
                <IdCard className="h-3.5 w-3.5" /> {t('profile.iin')}
              </dt>
              <dd className="font-mono text-surface-900">{user.iin || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-surface-500">{t('profile.email')}</dt>
              <dd className="text-surface-900">{user.email}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-surface-200 bg-white p-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-surface-500">
            <LayoutDashboard className="h-4 w-4" /> {t('profile.actions')}
          </h2>
          <div className="flex flex-col gap-2">
            <Link to={getHomeRoute(user)} className="btn-secondary justify-start">
              <LayoutDashboard className="h-4 w-4" />
              {isAdmin ? t('profile.goToAdmin') : isReviewer ? t('profile.goToReview') : t('profile.goToCabinet')}
            </Link>
            <Link to="/profile/change-password" className="btn-secondary justify-start">
              <KeyRound className="h-4 w-4" />
              {t('profile.changePassword')}
            </Link>

            {(!isAdmin && !isReviewer) && (
              <button
                onClick={handleTelegramLink}
                disabled={linkingTg}
                className="btn-secondary justify-start text-sky-600 hover:bg-sky-50 hover:text-sky-700"
              >
                {linkingTg ? <Spinner /> : <Send className="h-4 w-4" />}
                {t('profile.linkTelegram')}
              </button>
            )}

            <button
              onClick={logout}
              className="btn-secondary justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              {t('profile.logout')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
