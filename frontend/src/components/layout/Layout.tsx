import { Outlet, Navigate } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { useAuthStore } from '@/store/authStore';
import type { AppRole } from '@/types';
import { PageLoader } from '@/components/ui';
import { getHomeRoute, hasRole } from '@/utils/auth';
import { FaqChatWidget } from '../common/FaqChatWidget';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function DashboardLayout() {
  const { user } = useAuthStore();

  const showFaq =
    user && !hasRole(user, 'ADMIN') && !hasRole(user, 'REVIEWER');

  return (
    <div className="flex min-h-screen flex-col relative">
      <Header />
      <main className="flex-1 bg-surface-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
      <Footer />

      {showFaq && <FaqChatWidget />}
    </div>
  );
}

export function AdminLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 bg-surface-50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function GuestRoute() {
  const { isAuthenticated, user } = useAuthStore();
  if (isAuthenticated) {
    return <Navigate to={getHomeRoute(user)} replace />;
  }
  return <Outlet />;
}

export function RoleRoute({ allowedRoles }: { allowedRoles: AppRole[] }) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!user) {
    return <PageLoader />;
  }

  const isAllowed = allowedRoles.some((role) => hasRole(user, role));
  if (!isAllowed) {
    return <Navigate to={getHomeRoute(user)} replace />;
  }

  return <Outlet />;
}
