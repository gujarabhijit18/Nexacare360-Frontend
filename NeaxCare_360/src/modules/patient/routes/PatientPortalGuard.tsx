import { Navigate } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';

export function PatientPortalGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isGuest } = usePatientPortal();

  if (!isLoggedIn && !isGuest) {
    return <Navigate to="/patient/login" replace />;
  }

  return <>{children}</>;
}
