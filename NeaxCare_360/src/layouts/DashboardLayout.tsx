import { useState, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import { Sparkles, X, Menu } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { AIChatWidget } from '@/components/ai/AIChatWidget';
import { AIVoiceAssistant } from '@/components/ai/AIVoiceAssistant';
import { useApp } from '@/context/AppContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Button } from '@/components/ui/button';
import { useRegisterScrollLockRoot } from '@/hooks/useRegisterScrollLockRoot';
import { HidPatientBarcodeListener } from '@/components/patients/HidPatientBarcodeListener';

export function DashboardLayout() {
  const { theme } = useApp();
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const mainScrollRef = useRef<HTMLElement>(null);
  useRegisterScrollLockRoot(mainScrollRef);

  return (
    <div
      className={`flex h-full overflow-hidden bg-grid-pattern ${
        theme === 'dark' ? 'bg-[#030712] text-neutral-100' : 'bg-neutral-100 text-neutral-900'
      }`}
    >
      <HidPatientBarcodeListener />
      {!isMobile && <Sidebar onOpenAI={() => setAiSheetOpen(true)} />}
      {isMobile && (
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="p-0 w-72 max-w-[85vw] bg-white dark:bg-[#0b0f19]">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar
              mobile
              onOpenAI={() => {
                setAiSheetOpen(true);
                setMobileNav(false);
              }}
              onNavigate={() => setMobileNav(false)}
            />
          </SheetContent>
        </Sheet>
      )}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Navbar onVoiceOpen={() => setVoiceOpen(true)} onOpenMenu={() => setMobileNav(true)} />
        <main ref={mainScrollRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-clip scrollbar-dark p-3 sm:p-4 md:p-8 pb-24">
          <Outlet />
        </main>
      </div>

      <Sheet open={aiSheetOpen} onOpenChange={setAiSheetOpen}>
        <SheetContent side="right" className="flex flex-col bg-white dark:bg-[#0b0f19]">
          <SheetTitle className="sr-only">AI Assistant</SheetTitle>
          <div className="py-2 border-b border-neutral-200 dark:border-white/10 mb-4">
            <h2 className="text-lg font-bold text-neutral-900 dark:text-cyan-400">AI Assistant</h2>
          </div>
          <div className="flex-1 min-h-[280px]">
            <AIChatWidget compact />
          </div>
        </SheetContent>
      </Sheet>

      <AIVoiceAssistant open={voiceOpen} onOpenChange={setVoiceOpen} />

      {/* <div className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 sm:right-6 z-50 flex flex-col items-end gap-3 max-w-[calc(100vw-1.5rem)]">
        {chatOpen && (
          <div className="w-[min(360px,calc(100vw-3rem))] h-[min(400px,calc(100dvh-8rem))] rounded-xl border border-neutral-200 bg-white shadow-lg dark:border-white/10 dark:bg-[#0b0f19] dark:shadow-xl p-4 flex flex-col">
            <div className="flex justify-between items-center mb-3 border-b border-neutral-100 dark:border-white/5 pb-2">
              <span className="font-bold text-sm text-neutral-900 dark:text-white">AI Chat</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <AIChatWidget compact />
          </div>
        )}
        <button
          type="button"
          aria-label="Open AI chat"
          onClick={() => setChatOpen(!chatOpen)}
          className="ai-chat-fab h-14 w-14 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-600 to-cyan-500 shadow-lg hover:shadow-xl transition-shadow"
        >
          <Sparkles size={26} strokeWidth={2.25} aria-hidden />
        </button>
      </div> */}
    </div>
  );
}
