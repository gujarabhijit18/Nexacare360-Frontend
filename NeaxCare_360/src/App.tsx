import { BrowserRouter } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AIProvider } from './context/AIContext';
import { AppRoutes } from './routes';

function App() {
  return (
    <AppProvider>
      <AIProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AIProvider>
    </AppProvider>
  );
}

export default App;
