import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { PharmacyProvider } from './modules/pharmacy/context/PharmacyContext';
import { AIProvider } from './context/AIContext';
import { AppRoutes } from './routes';

function App() {
  return (
    <AppProvider>
      <PharmacyProvider>
        <AIProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AIProvider>
      </PharmacyProvider>
    </AppProvider>
  );
}

export default App;
