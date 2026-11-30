import { Navigate, Outlet } from 'react-router';

import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api-client';

import { getDashboardPath, useMe, type UserRole } from '../api';

type ProtectedRouteProps = {
  allowedRoles?: UserRole[];
};

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { data: user, isPending, isError, error } = useMe();

  if (isPending) {
    return <Skeleton className="h-32 w-full" />;
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 401) {
      return <Navigate to="/login" replace />;
    }
    throw error;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }
  return <Outlet />;
}
