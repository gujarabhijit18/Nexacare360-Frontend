import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { PharmacyProvider } from './modules/pharmacy/context/PharmacyContext';
import { LabProvider } from './modules/lab/context/LabContext';
import { AIProvider } from './context/AIContext';
import { AppRoutes } from './routes';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <PharmacyProvider>
          <LabProvider>
            <AIProvider>
              <AppRoutes />
            </AIProvider>
          </LabProvider>
        </PharmacyProvider>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
