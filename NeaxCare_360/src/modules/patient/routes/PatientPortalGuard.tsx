import { Navigate, useLocation } from 'react-router-dom';
import { usePatientPortal } from '../context/PatientPortalContext';

export function PatientPortalGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, isGuest, isLoading, selectedHospitalId, selectedPatientId } = usePatientPortal();
  const location = useLocation();

  if (isLoading) return null;

  if (!isLoggedIn && !isGuest) {
    return <Navigate to="/patient/login" replace />;
  }

  if (isLoggedIn) {
    // If hospital selection is pending and user is not on select-hospital page
    if (!selectedHospitalId && location.pathname !== '/patient/select-hospital') {
      return <Navigate to="/patient/select-hospital" replace />;
    }

    // If patient selection is pending and user is not on select-patient page
    if (selectedHospitalId && !selectedPatientId && location.pathname !== '/patient/select-patient') {
      return <Navigate to="/patient/select-patient" replace />;
    }
  }

  return <>{children}</>;
}
