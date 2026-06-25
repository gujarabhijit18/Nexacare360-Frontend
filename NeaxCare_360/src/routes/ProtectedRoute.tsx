import { Navigate, useParams, useLocation } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { VALID_ROLES, type UserRole } from '@/data/roles';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();
  const { role } = useParams<{ role: string }>();
  const location = useLocation();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (role && !VALID_ROLES.includes(role as UserRole)) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }
  if (role && role !== currentUser.role) {
    return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
  }

  // Page-level authorization check
  const pathParts = location.pathname.split('/');
  // URL structure is /:role/:page (e.g. /lab/patients -> pathParts[2] is 'patients')
  const page = pathParts[2] || 'dashboard';

  if (page !== 'dashboard') {
    const allowedItems = ROLE_NAV_ITEMS[currentUser.role as UserRole] || [];
    if (!allowedItems.includes(page as any)) {
      return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
    }
  }

  return <>{children}</>;
}
