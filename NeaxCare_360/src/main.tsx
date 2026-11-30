import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import './i18n'
import './index.css'
import App from './App.tsx'
import { queryClient } from './lib/queryClient'
import { initNetworkConnectivity } from './utils/networkConnectivity'
import { initOfflineSync } from './offline'

initNetworkConnectivity()
initOfflineSync()

const isPatientPath = window.location.pathname.startsWith('/patient')
const savedTheme = localStorage.getItem('nexacare_theme')
if (savedTheme === 'dark' && !isPatientPath) {
  document.documentElement.classList.add('dark')
} else {
  document.documentElement.classList.remove('dark')
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
)
