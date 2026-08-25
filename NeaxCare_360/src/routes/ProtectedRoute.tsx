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

  const getDefaultPath = (uRole: string) => {
    if (uRole === 'housekeeping') return `/${uRole}/housekeeping`;
    if (uRole === 'radiology') return `/${uRole}/radiology-orders`;
    return `/${uRole}/dashboard`;
  };

  if (role && !VALID_ROLES.includes(role as UserRole)) {
    return <Navigate to={getDefaultPath(currentUser.role)} replace />;
  }
  if (role && role !== currentUser.role) {
    return <Navigate to={getDefaultPath(currentUser.role)} replace />;
  }

  // Page-level authorization check
  const pathParts = location.pathname.split('/');
  // URL structure is /:role/:page (e.g. /lab/patients -> pathParts[2] is 'patients')
  const page = pathParts[2] || (currentUser.role === 'housekeeping' ? 'housekeeping' : currentUser.role === 'radiology' ? 'radiology-orders' : 'dashboard');

  const allowedItems = ROLE_NAV_ITEMS[currentUser.role as UserRole] || [];

  if (page !== 'dashboard' || !allowedItems.includes('dashboard')) {
    const isAiModule = ['ai-whatsapp', 'ai-message-reminder', 'ai-voice-reminder', 'ai-incoming-call', 'ai-faq', 'ai-insights', 'ai-revenue-forecast'].includes(page);
    const isCmsModule = ['cms-icu-dashboard', 'cms-live-monitoring', 'cms-critical-alerts', 'cms-vital-history', 'cms-reports'].includes(page);
    const isVoiceAiControlCenter = page === 'voice-ai';

<<<<<<< HEAD
    const isIpdSubPage = ['ipd', 'discharge', 'admissions'].includes(page);
=======
    const isPharmacyModule = page.startsWith('pharmacy-') || ['medicines', 'inventory', 'prescriptions', 'suppliers', 'purchases', 'pharmacy-dashboard', 'pharmacy-billing', 'pharmacy-reports'].includes(page);
>>>>>>> Aditya

    let isAllowed = false;
    if (isVoiceAiControlCenter) {
      isAllowed = currentUser.role === 'admin';
    } else if (isAiModule) {
      isAllowed = currentUser.role === 'admin' || currentUser.role === 'reception' || currentUser.role === 'doctor';
    } else if (isCmsModule) {
      isAllowed = currentUser.role === 'admin' || currentUser.role === 'doctor' || currentUser.role === 'nurse';
<<<<<<< HEAD
    } else if (isIpdSubPage) {
      isAllowed = ['admin', 'doctor', 'nurse', 'reception', 'accountant'].includes(currentUser.role);
=======
    } else if (isPharmacyModule) {
      isAllowed = currentUser.role === 'pharmacy' || currentUser.role === 'admin' || currentUser.role === 'accountant';
>>>>>>> Aditya
    } else if (page === 'confirm-visit-list') {
      isAllowed = allowedItems.includes('appointments');
    } else if (page === 'pharmacy-dashboard') {
      isAllowed = currentUser.role === 'pharmacy' || currentUser.role === 'admin';
    } else {
      isAllowed = allowedItems.includes(page as any);
    }

    if (!isAllowed) {
      return <Navigate to={getDefaultPath(currentUser.role)} replace />;
    }
  }

  return <>{children}</>;
}
