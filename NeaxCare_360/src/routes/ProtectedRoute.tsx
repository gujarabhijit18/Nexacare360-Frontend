import { Navigate, useParams, useLocation } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { VALID_ROLES, type UserRole } from '@/data/roles';
import { ROLE_NAV_ITEMS } from '@/hooks/useRoleNav';
import { usePageAccess } from '@/modules/access/AccessProvider';
import { AccessCheck, ModuleRestricted, SubscriptionRestricted } from '@/modules/access/AccessScreens';

function defaultPath(role: string) {
  if (role === 'housekeeping') return `/${role}/housekeeping`;
  if (role === 'radiology') return `/${role}/radiology-orders`;
  return `/${role}/dashboard`;
}

export function roleAllowsPage(role: string, page: string) {
  const allowedItems = ROLE_NAV_ITEMS[role as UserRole] || [];
  if (page === 'dashboard' && allowedItems.includes('dashboard')) return true;

  const isAiModule = ['voice-ai', 'ai-whatsapp', 'ai-message-reminder', 'ai-email-reminder', 'ai-voice-reminder', 'ai-incoming-call', 'ai-faq', 'ai-insights', 'ai-revenue-forecast'].includes(page);
  const isCmsModule = ['cms-icu-dashboard', 'cms-live-monitoring', 'cms-critical-alerts', 'cms-vital-history', 'cms-reports'].includes(page);
  const isPharmacyModule = page.startsWith('pharmacy-') || ['medicines', 'inventory', 'prescriptions', 'suppliers', 'purchases', 'pharmacy-dashboard', 'pharmacy-billing', 'pharmacy-reports'].includes(page);

  if (page === 'voice-ai') return role === 'admin';
  if (isAiModule) return role === 'admin' || role === 'reception' || role === 'doctor';
  if (isCmsModule) return role === 'admin' || role === 'doctor' || role === 'nurse';
  if (isPharmacyModule) return role === 'pharmacy' || role === 'admin' || role === 'accountant';
  if (page === 'confirm-visit-list') return allowedItems.includes('appointments');
  if (page === 'room-charges-setup') return allowedItems.includes('bed-allocation');
  if (page === 'pharmacy-dashboard') return role === 'pharmacy' || role === 'admin';
  return (allowedItems as string[]).includes(page);
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();
  const { role } = useParams<{ role: string }>();
  const location = useLocation();
  const page = location.pathname.split('/')[2]
    || (currentUser?.role === 'housekeeping' ? 'housekeeping' : currentUser?.role === 'radiology' ? 'radiology-orders' : 'dashboard');
  const roleAllowed = currentUser ? roleAllowsPage(currentUser.role, page) : false;
  const access = usePageAccess(page, roleAllowed);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (role && !VALID_ROLES.includes(role as UserRole)) {
    return <Navigate to={defaultPath(currentUser.role)} replace />;
  }
  if (role && role !== currentUser.role) {
    return <Navigate to={defaultPath(currentUser.role)} replace />;
  }
  if (!roleAllowed || access.reason === 'rbac') {
    return <Navigate to={defaultPath(currentUser.role)} replace />;
  }
  if (access.pending) return <AccessCheck />;
  if (!access.allowed && access.reason === 'subscription') return <SubscriptionRestricted />;
  if (!access.allowed && access.reason === 'module') return <ModuleRestricted />;

  return <>{children}</>;
}
