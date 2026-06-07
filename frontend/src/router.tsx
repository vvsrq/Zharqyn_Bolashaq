import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import {
  MainLayout,
  DashboardLayout,
  AdminLayout,
  ProtectedRoute,
  GuestRoute,
  RoleRoute,
} from '@/components/layout/Layout';

// Public pages
import { LandingPage } from '@/pages/public/LandingPage';
import { CatalogPage } from '@/pages/public/CatalogPage';
import { CheckStatusPage } from '@/pages/public/CheckStatusPage';
import { NotFoundPage } from '@/pages/public/NotFoundPage';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyOtpPage } from '@/pages/auth/VerifyOtpPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';

// Applicant pages
import { DashboardPage } from '@/pages/applicant/DashboardPage';
import { ApplicationWizardPage } from '@/pages/applicant/ApplicationWizardPage';
import { ApplicationDetailPage } from '@/pages/applicant/ApplicationDetailPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ChangePasswordPage } from '@/pages/ChangePasswordPage';

// Admin pages
import { AdminApplicationsPage } from '@/pages/admin/AdminApplicationsPage';
import { AdminApplicationDetailPage } from '@/pages/admin/AdminApplicationDetailPage';
import { AdminMonitoringDashboardPage } from '@/pages/admin/AdminMonitoringDashboardPage';
import { AdminMonitoringRecipientPage } from '@/pages/admin/AdminMonitoringRecipientPage';
import { AnalyticsPage } from '@/pages/admin/AnalyticsPage';

// Reviewer pages
import { ReviewerAssignmentsPage } from '@/pages/reviewer/ReviewerAssignmentsPage';
import { ReviewerWorkspacePage } from '@/pages/reviewer/ReviewerWorkspacePage';

// Career pages
import { CareerLandingPage } from '@/pages/career/CareerLandingPage';
import { CareerTextAnalyzePage } from '@/pages/career/CareerTextAnalyzePage';
import { CareerResultsPage } from '@/pages/career/CareerResultsPage';
import { CareerTestPage } from '@/pages/career/CareerTestPage';
import { CareerHandoffPage } from '@/pages/career/CareerHandoffPage';


const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      // Public
      { path: '/', element: <LandingPage /> },
      { path: '/catalog', element: <CatalogPage /> },
      { path: '/check-status', element: <CheckStatusPage /> },

      // Guest only (redirect to dashboard if authenticated)
      {
        element: <GuestRoute />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '/verify-otp', element: <VerifyOtpPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
        ],
      },
    ],
  },

  // Protected — applicant cabinet
  {
    element: <DashboardLayout />,
    children: [
      // Профиль и смена пароля — доступны всем авторизованным
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/profile', element: <ProfilePage /> },
          { path: '/profile/change-password', element: <ChangePasswordPage /> },
        ],
      },
      // Заявки и дашборд — только для обычных пользователей (ROLE_USER)
      {
        element: <RoleRoute allowedRoles={['USER']} />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/application/:id/edit', element: <ApplicationWizardPage /> },
          { path: '/application/:id', element: <ApplicationDetailPage /> },

          // Career pages
          { path: '/career', element: <CareerLandingPage /> },
          { path: '/career/text-analyze', element: <CareerTextAnalyzePage /> },
          { path: '/career/results/:id', element: <CareerResultsPage /> },
          { path: '/career/test', element: <CareerTestPage /> },
          { path: '/career/handoff', element: <CareerHandoffPage /> },
        ],
      },
    ],
  },

  // Protected — admin panel
  {
    element: <AdminLayout />,
    children: [
      {
        element: <RoleRoute allowedRoles={['REVIEWER', 'ADMIN']} />,
        children: [
          { path: '/review', element: <ReviewerAssignmentsPage /> },
          { path: '/review/applications/:id', element: <ReviewerWorkspacePage /> },
        ],
      },
      {
        element: <RoleRoute allowedRoles={['ADMIN']} />,
        children: [
          { path: '/admin', element: <AdminApplicationsPage /> },
          { path: '/admin/applications/:id', element: <AdminApplicationDetailPage /> },
          { path: '/admin/monitoring', element: <AdminMonitoringDashboardPage /> },
          { path: '/admin/monitoring/:applicationId', element: <AdminMonitoringRecipientPage /> },
          { path: '/admin/analytics', element: <AnalyticsPage /> },
        ],
      },
    ],
  },

  // 404 Catch-all Route
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
