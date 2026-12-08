import { createBrowserRouter, type RouteObject } from 'react-router';

import { RootLayout } from '@/app/layouts/root-layout';
import { LinkDetailsPage } from '@/features/links/pages/link-details-page';
import { LinksPage } from '@/features/links/pages/links-page';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { RouteErrorPage } from '@/pages/route-error-page';
import { LoginPage } from '@/features/auth/pages/login-page';
import { ProtectedRoute } from '@/features/auth/components/protected-route';
import { AdminDashboardPage } from '@/features/dashboard/pages/admin-dashboard-page';
import { TeacherDashboardPage } from '@/features/dashboard/pages/teacher-dashboard-page';
import { StudentDashboardPage } from '@/features/dashboard/pages/student-dashboard-page';

// Add new pages here. Nested routes render inside <Outlet /> of RootLayout.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'links', element: <LinksPage /> },
      { path: 'links/:id', element: <LinkDetailsPage /> },
      {
        element: <ProtectedRoute allowedRoles={['ADMIN']} />,
        children: [{ path: 'admin', element: <AdminDashboardPage /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={['TEACHER']} />,
        children: [{ path: 'teacher', element: <TeacherDashboardPage /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={['STUDENT']} />,
        children: [{ path: 'student', element: <StudentDashboardPage /> }],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorPage />,
  },
];

export const router = createBrowserRouter(routes);
