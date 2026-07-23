export function PatientAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-hidden">
      {children}
    </div>
  );
}
