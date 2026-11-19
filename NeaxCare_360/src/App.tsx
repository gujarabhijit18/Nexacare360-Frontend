import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { OverlayScrollLockProvider } from './context/OverlayScrollLockContext';
import { ToastProvider } from './hooks/useToast';
import { PharmacyProvider } from './modules/pharmacy/context/PharmacyContext';
import { LabProvider } from './modules/lab/context/LabContext';
import { AIProvider } from './context/AIContext';
import { PatientPortalProvider } from './modules/patient/context/PatientPortalContext';
import { AppRoutes } from './routes';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppThemeProvider } from './theme/AppThemeProvider';
import { NetworkStatusBanner } from './components/common/NetworkStatusBanner';

function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppThemeProvider>
          <ToastProvider>
            <BrowserRouter>
              <OverlayScrollLockProvider>
              <PatientPortalProvider>
                <PharmacyProvider>
                  <LabProvider>
                    <AIProvider>
                      <div className="flex h-dvh min-h-0 flex-col">
                        <NetworkStatusBanner />
                        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                          <AppRoutes />
                        </div>
                      </div>
                    </AIProvider>
                  </LabProvider>
                </PharmacyProvider>
              </PatientPortalProvider>
              </OverlayScrollLockProvider>
            </BrowserRouter>
          </ToastProvider>
        </AppThemeProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
