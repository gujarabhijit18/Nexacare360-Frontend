import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ToastProvider } from './hooks/useToast';
import { PharmacyProvider } from './modules/pharmacy/context/PharmacyContext';
import { LabProvider } from './modules/lab/context/LabContext';
import { AIProvider } from './context/AIContext';
import { PatientPortalProvider } from './modules/patient/context/PatientPortalContext';
import { AppRoutes } from './routes';
import { ErrorBoundary } from './components/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <ToastProvider>
          <BrowserRouter>
            <PatientPortalProvider>
              <PharmacyProvider>
                <LabProvider>
                  <AIProvider>
                    <AppRoutes />
                  </AIProvider>
                </LabProvider>
              </PharmacyProvider>
            </PatientPortalProvider>
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
