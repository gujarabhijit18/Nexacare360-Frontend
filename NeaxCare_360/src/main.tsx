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

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/push-sw.js', { scope: '/' }).catch((err) => {
      console.warn('Service worker registration failed:', err)
    })
  })
}

const savedTheme = localStorage.getItem('nexacare_theme')
if (savedTheme === 'dark') {
  document.documentElement.classList.add('dark')
} else {
  document.documentElement.classList.remove('dark')
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
)
