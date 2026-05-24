import { Navigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { VALID_ROLES, type UserRole } from '@/data/roles';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();
  const { role } = useParams<{ role: string }>();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (role && !VALID_ROLES.includes(role as UserRole)) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }
  if (role && role !== currentUser.role) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }

  return <>{children}</>;
}
