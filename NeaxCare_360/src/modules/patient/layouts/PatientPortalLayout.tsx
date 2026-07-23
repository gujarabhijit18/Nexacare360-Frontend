import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { PatientSidebar } from '../components/PatientSidebar';
import { PatientHeader } from '../components/PatientHeader';
import { patientShell } from '../styles';

export function PatientPortalLayout() {
  const [mobileNav, setMobileNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');

  return (
    <div className={`flex ${patientShell}`}>
      {!isMobile && <PatientSidebar />}
      {isMobile && (
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="p-0 w-72 max-w-[85vw] bg-white border-r border-slate-200">
            <PatientSidebar mobile onNavigate={() => setMobileNav(false)} />
          </SheetContent>
        </Sheet>
      )}
      <div className="flex-1 flex flex-col min-w-0">
        {isMobile && (
          <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 lg:hidden bg-white">
            <Button variant="ghost" size="icon" onClick={() => setMobileNav(true)} aria-label="Open menu">
              <Menu size={20} />
            </Button>
            <span className="font-bold text-sm text-indigo-600">NexaCare Patient</span>
          </div>
        )}
        <PatientHeader />
        <main className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-100">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
