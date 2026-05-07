// src/components/layout/Header.tsx
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/utils/helpers';
import { GraduationCap, Menu, X, LogOut, User, LayoutDashboard, Search } from 'lucide-react';
import { getHomeRoute, hasRole } from '@/utils/auth';
import { ManagerAiAssistant } from '../admin/ManagerAiAssistant';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useAuthStore();
  const { logout, fetchUser } = useAuth();
  const location = useLocation();

  const isLanding = location.pathname === '/';
  const isAdmin = hasRole(user, 'ADMIN');
  const isReviewer = hasRole(user, 'REVIEWER') || isAdmin;
  const isManager = isAdmin || isReviewer; // <-- Добавили флаг менеджера
  const homeRoute = getHomeRoute(user);

  useEffect(() => {
    if (isAuthenticated && !user) {
      void fetchUser();
    }
  },[fetchUser, isAuthenticated, user]);

  const navLinks = isAuthenticated
    ? [
        ...(isAdmin ?[
          { to: '/admin', label: 'Админ заявки', match: '/admin' },
          { to: '/admin/monitoring', label: 'Мониторинг', match: '/admin/monitoring' },
          { to: '/admin/analytics', label: 'Аналитика', match: '/admin/analytics' }, // <-- Добавили Аналитику
        ] : []),
        ...(isReviewer ?[{ to: '/review', label: 'Review', match: '/review' }] :[]),
        { to: '/dashboard', label: 'Кабинет', match: '/dashboard' },
        { to: '/career', label: 'Профориентация (AI)' },
        { to: '/catalog', label: 'Каталог программ' },
      ]
    :[
        { to: '/catalog', label: 'Каталог программ' },
        { to: '/check-status', label: 'Проверить статус' },
      ];

  const isLinkActive = (to: string, match?: string) => {
    if (location.pathname === to) {
      return true;
    }

    if (!match) {
      return false;
    }

    return location.pathname.startsWith(`${match}/`);
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full border-b backdrop-blur-xl transition-all duration-300',
        isLanding
          ? 'border-white/10 bg-surface-900/80'
          : 'border-surface-200 bg-white/80'
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-500/25">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span
              className={cn(
                'font-display text-lg leading-none',
                isLanding ? 'text-white' : 'text-surface-900'
              )}
            >
              Zharqyn
            </span>
            <span
              className={cn(
                'ml-1 font-display text-lg leading-none',
                isLanding ? 'text-gold-400' : 'text-brand-600'
              )}
            >
              Bolashaq
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                  'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                isLinkActive(link.to, link.match)
                  ? isLanding
                    ? 'bg-white/10 text-white'
                    : 'bg-brand-50 text-brand-700'
                  : isLanding
                    ? 'text-white/70 hover:bg-white/5 hover:text-white'
                    : 'text-surface-600 hover:bg-surface-50 hover:text-surface-900'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right side */}
        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated ? (
            <>
              {/* Кнопка Cmd+K для ManagerAiAssistant */}
              {isManager && (
                <button
                  onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
                  className="hidden lg:flex items-center gap-2 rounded-xl border border-surface-200 bg-surface-50 px-3 py-1.5 text-xs text-surface-500 hover:bg-surface-100 transition-colors mr-2"
                >
                  <Search className="h-3.5 w-3.5" />
                  Поиск
                  <kbd className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded shadow-sm border border-surface-200">⌘K</kbd>
                </button>
              )}

              {isAdmin && (
                <Link to={isAdmin ? '/admin' : '/review'} className="btn-ghost text-xs">
                  <LayoutDashboard className="h-4 w-4" />
                  {isAdmin ? 'Админ' : 'Review'}
                </Link>
              )}
              {!isAdmin && isReviewer && (
                <Link to="/review" className="btn-ghost text-xs">
                  <LayoutDashboard className="h-4 w-4" />
                  Review
                </Link>
              )}
              <Link
                to={homeRoute}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors',
                  isLanding
                    ? 'text-white/80 hover:bg-white/10 hover:text-white'
                    : 'text-surface-600 hover:bg-surface-50'
                )}
              >
                <User className="h-4 w-4" />
                {user?.firstName || 'Профиль'}
              </Link>
              <button
                onClick={logout}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors',
                  isLanding
                    ? 'text-white/60 hover:bg-white/10 hover:text-white'
                    : 'text-surface-400 hover:bg-surface-50 hover:text-red-600'
                )}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={cn(
                  'rounded-xl px-5 py-2.5 text-sm font-medium transition-colors',
                  isLanding
                    ? 'text-white/80 hover:bg-white/10 hover:text-white'
                    : 'text-surface-600 hover:bg-surface-50'
                )}
              >
                Войти
              </Link>
              <Link to="/register" className="btn-primary text-sm">
                Регистрация
              </Link>
            </>
          )}
        </div>

        {/* Mobile burger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className={cn(
            'rounded-lg p-2 md:hidden',
            isLanding ? 'text-white' : 'text-surface-700'
          )}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="animate-slide-down border-t border-surface-200 bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-4 py-3 text-sm font-medium text-surface-700 transition-colors hover:bg-surface-50"
              >
                {link.label}
              </Link>
            ))}
            {isAuthenticated ? (
              <button
                onClick={() => { logout(); setMobileOpen(false); }}
                className="mt-2 rounded-lg px-4 py-3 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
              >
                Выйти
              </button>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full text-center">
                  Войти
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full text-center">
                  Регистрация
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}

      {/* Рендер самого модального окна AI Ассистента */}
      {isManager && <ManagerAiAssistant />}
    </header>
  );
}