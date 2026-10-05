import { Navigate, useLocation } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function PatientPortalGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isGuest, isLoading, selectedPatientId } = usePatientPortal();
  const location = useLocation();

  if (isLoading) return null;

  if (!isLoggedIn && !isGuest) {
    return <Navigate to="/patient/login" replace />;
  }

  if (isLoggedIn) {
    // Hospital selection removed - only patient selection is required
    if (!selectedPatientId && location.pathname !== '/patient/select-patient' && location.pathname !== '/patient/login') {
      return <Navigate to="/patient/select-patient" replace />;
    }
  }

  return <>{children}</>;
}
