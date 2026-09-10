import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sparkles, X, Menu } from 'lucide-react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Navbar } from '@/components/layout/Navbar';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { AIChatWidget } from '@/components/ai/AIChatWidget';
import { AIVoiceAssistant } from '@/components/ai/AIVoiceAssistant';
import { useApp } from '@/context/AppContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Button } from '@/components/ui/button';

export function DashboardLayout() {
  const { theme } = useApp();
  const [aiSheetOpen, setAiSheetOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');

  return (
    <div
      className={`flex h-screen overflow-hidden bg-grid-pattern ${
        theme === 'dark' ? 'bg-[#030712] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {!isMobile && <Sidebar onOpenAI={() => setAiSheetOpen(true)} />}
      {isMobile && (
        <Sheet open={mobileNav} onOpenChange={setMobileNav}>
          <SheetContent side="left" className="p-0 w-72 max-w-[85vw] bg-white dark:bg-[#0b0f19]">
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
        {isMobile && (
          <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-white/5 lg:hidden bg-white dark:bg-[#0b0f19]">
            <Button variant="ghost" size="icon" onClick={() => setMobileNav(true)}>
              <Menu size={20} />
            </Button>
            <span className="font-bold text-sm text-slate-800 dark:text-cyan-400">NexaCare AI 360</span>
          </div>
        )}
        <Navbar onVoiceOpen={() => setVoiceOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      <Sheet open={aiSheetOpen} onOpenChange={setAiSheetOpen}>
        <SheetContent side="right" className="flex flex-col bg-white dark:bg-[#0b0f19]">
          <div className="py-2 border-b border-slate-200 dark:border-white/10 mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-cyan-400">AI Assistant</h2>
          </div>
          <div className="flex-1 min-h-[280px]">
            <AIChatWidget compact />
          </div>
        </SheetContent>
      </Sheet>

      <AIVoiceAssistant open={voiceOpen} onOpenChange={setVoiceOpen} />

      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {chatOpen && (
          <div className="w-[min(360px,calc(100vw-3rem))] h-[400px] rounded-xl border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-[#0b0f19] dark:shadow-xl p-4 flex flex-col">
            <div className="flex justify-between items-center mb-3 border-b border-slate-100 dark:border-white/5 pb-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">AI Chat</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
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
      </div>
    </div>
  );
}
