import { useState, useRef, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, Heart } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { PatientSidebar } from '../components/PatientSidebar';
import { PatientHeader } from '../components/PatientHeader';
import { useRegisterScrollLockRoot } from '@/hooks/useRegisterScrollLockRoot';

export function PatientPortalLayout() {
  const [mobileNav, setMobileNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const mainScrollRef = useRef<HTMLElement>(null);
  useRegisterScrollLockRoot(mainScrollRef);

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
    <div className="patient-portal-scope flex h-[100dvh] min-h-0 overflow-hidden bg-slate-50 text-slate-900 min-w-0">
      {/* Desktop Sidebar */}
      {!isMobile && <PatientSidebar />}

      {/* Mobile Drawer */}
      {isMobile && (
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="patient-portal-scope p-0 w-72 max-w-[85vw] bg-white border-r border-slate-200 text-slate-900">
            <SheetTitle className="sr-only">Patient Portal Navigation</SheetTitle>
            <PatientSidebar mobile onNavigate={() => setMobileNav(false)} />
          </SheetContent>
        </Sheet>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden overflow-x-clip bg-slate-50">
        {/* Mobile top bar */}
        {isMobile && (
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-200 lg:hidden bg-white shrink-0 min-w-0 shadow-sm">
            <div className="flex items-center gap-2.5">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileNav(true)}
                aria-label="Open menu"
                className="shrink-0 h-9 w-9 rounded-xl hover:bg-slate-100"
              >
                <Menu size={20} className="text-slate-700" />
              </Button>
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                  <Heart size={14} className="fill-white/30" />
                </div>
                <span className="font-extrabold text-sm text-slate-900 tracking-tight">NexaCare</span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
              Patient Portal
            </span>
          </div>
        )}

        {/* Global sticky header */}
        <div className="shrink-0 min-w-0">
          <PatientHeader />
        </div>

        {/* Scrollable view container */}
        <main
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto min-h-0 min-w-0 p-3.5 sm:p-5 md:p-6 lg:p-8 pb-28 sm:pb-24 overscroll-contain"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
