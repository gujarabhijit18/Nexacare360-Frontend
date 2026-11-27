import { Navigate, useLocation } from 'react-router-dom';
import { getApiAccessToken, hasApiAccessToken, isJwtTokenExpired } from '@/api/api';
import { usePatientPortal } from '../context/PatientPortalContext';

export function PatientPortalGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isLoading, selectedPatientId, availablePatientsForHospital } = usePatientPortal();
  const location = useLocation();

  if (isLoading) return null;

  const token = getApiAccessToken();
  const hasValidSession = isLoggedIn && hasApiAccessToken() && Boolean(token) && !isJwtTokenExpired(token);

  if (!hasValidSession) {
    return <Navigate to="/patient/login" replace />;
  }

  if (
    !selectedPatientId &&
    availablePatientsForHospital.length > 1 &&
    location.pathname !== '/patient/select-patient' &&
    location.pathname !== '/patient/login'
  ) {
    return <Navigate to="/patient/select-patient" replace />;
  }

  return <>{children}</>;
}
