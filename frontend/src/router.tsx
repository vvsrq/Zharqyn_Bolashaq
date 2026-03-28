import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import {
  MainLayout,
  DashboardLayout,
  AdminLayout,
  ProtectedRoute,
  GuestRoute,
} from '@/components/layout/Layout';

// Public pages
import { LandingPage } from '@/pages/public/LandingPage';
import { CatalogPage } from '@/pages/public/CatalogPage';
import { CheckStatusPage } from '@/pages/public/CheckStatusPage';

// Auth pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { VerifyOtpPage } from '@/pages/auth/VerifyOtpPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';

// Applicant pages
import { DashboardPage } from '@/pages/applicant/DashboardPage';
import { ApplicationWizardPage } from '@/pages/applicant/ApplicationWizardPage';
import { ApplicationDetailPage } from '@/pages/applicant/ApplicationDetailPage';

// Admin pages
import { AdminApplicationsPage } from '@/pages/admin/AdminApplicationsPage';
import { AdminApplicationDetailPage } from '@/pages/admin/AdminApplicationDetailPage';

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
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/application/:id/edit', element: <ApplicationWizardPage /> },
          { path: '/application/:id', element: <ApplicationDetailPage /> },
        ],
      },
    ],
  },

  // Protected — admin panel
  {
    element: <AdminLayout />,
    children: [
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/admin', element: <AdminApplicationsPage /> },
          { path: '/admin/applications/:id', element: <AdminApplicationDetailPage /> },
        ],
      },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
