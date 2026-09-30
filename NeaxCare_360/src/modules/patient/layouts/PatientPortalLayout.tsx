import { useState, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { PatientSidebar } from '../components/PatientSidebar';
import { PatientHeader } from '../components/PatientHeader';
import { useRegisterScrollLockRoot } from '@/hooks/useRegisterScrollLockRoot';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function PatientPortalLayout() {
  const [mobileNav, setMobileNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const mainScrollRef = useRef<HTMLElement>(null);
  useRegisterScrollLockRoot(mainScrollRef);

  return (
    <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-neutral-100 text-neutral-900 min-w-0">
      {!isMobile && <PatientSidebar />}
      {isMobile && (
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="p-0 w-72 max-w-[85vw] bg-white border-r border-neutral-200">
            <SheetTitle className="sr-only">Patient Portal Navigation</SheetTitle>
            <PatientSidebar mobile onNavigate={() => setMobileNav(false)} />
          </SheetContent>
        </Sheet>
      )}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden overflow-x-clip">
        {isMobile && (
          <div className="flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-neutral-200 lg:hidden bg-white shrink-0 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => setMobileNav(true)} aria-label="Open menu" className="shrink-0">
              <Menu size={20} />
            </Button>
            <span className="font-bold text-sm text-indigo-600 truncate min-w-0">NexaCare Patient</span>
          </div>
        )}
        <div className="shrink-0 min-w-0">
          <PatientHeader />
        </div>
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto min-h-0 min-w-0 p-3 sm:p-4 md:p-6 lg:p-8 pb-24 bg-neutral-100 overscroll-contain">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
