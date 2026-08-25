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
    const isAiModule = ['ai-whatsapp', 'ai-message-reminder', 'ai-voice-reminder', 'ai-incoming-call', 'ai-faq', 'ai-insights', 'ai-revenue-forecast'].includes(page);
    const isCmsModule = ['cms-icu-dashboard', 'cms-live-monitoring', 'cms-critical-alerts', 'cms-vital-history', 'cms-reports'].includes(page);
    const isVoiceAiControlCenter = page === 'voice-ai';

    const isPharmacyModule = page.startsWith('pharmacy-') || ['medicines', 'inventory', 'prescriptions', 'suppliers', 'purchases', 'pharmacy-dashboard', 'pharmacy-billing', 'pharmacy-reports'].includes(page);

    let isAllowed = false;
    if (isVoiceAiControlCenter) {
      isAllowed = currentUser.role === 'admin';
    } else if (isAiModule) {
      isAllowed = currentUser.role === 'admin' || currentUser.role === 'reception' || currentUser.role === 'doctor';
    } else if (isCmsModule) {
      isAllowed = currentUser.role === 'admin' || currentUser.role === 'doctor' || currentUser.role === 'nurse';
    } else if (isPharmacyModule) {
      isAllowed = currentUser.role === 'pharmacy' || currentUser.role === 'admin' || currentUser.role === 'accountant';
    } else if (page === 'confirm-visit-list') {
      const allowedItems = ROLE_NAV_ITEMS[currentUser.role as UserRole] || [];
      isAllowed = allowedItems.includes('appointments');
    } else {
      const allowedItems = ROLE_NAV_ITEMS[currentUser.role as UserRole] || [];
      isAllowed = allowedItems.includes(page as any);
    }

    if (!isAllowed) {
      return <Navigate to={`/${currentUser.role}/dashboard`} replace />;
    }
  }

  return <>{children}</>;
}
