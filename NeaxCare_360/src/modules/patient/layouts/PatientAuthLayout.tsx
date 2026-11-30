import { useEffect } from 'react';

export function PatientAuthLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => {
      const savedTheme = localStorage.getItem('nexacare_theme');
      if (wasDark || savedTheme === 'dark') {
        root.classList.add('dark');
      }
    };
  }, []);

  return (
    <div className="patient-portal-scope min-h-[100dvh] min-w-0 bg-white text-slate-900 overflow-x-clip">
      {children}
    </div>
  );
}
