import { Sun, Moon } from 'lucide-react';
import { motion } from 'framer-motion';

export interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <button
      onClick={onToggle}
      aria-label="Toggle theme"
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`
        relative flex items-center justify-center h-9 w-9 rounded-xl overflow-hidden
        transition-all duration-300 ease-out border shadow-sm cursor-pointer
        ${isDark 
          ? 'bg-[#151c2c] border-white/10 hover:bg-white/10 shadow-black/20' 
          : 'bg-white border-neutral-200/80 hover:bg-neutral-50 hover:border-neutral-300 hover:shadow-md'
        }
      `}
    >
      {/* Background glow effect for dark mode */}
      {isDark && (
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 to-purple-500/10 opacity-50 pointer-events-none" />
      )}

      {/* Sun Icon (Light Mode) */}
      <motion.div
        initial={false}
        animate={{
          scale: isDark ? 0.5 : 1,
          opacity: isDark ? 0 : 1,
          rotate: isDark ? -90 : 0,
        }}
        transition={{ type: 'spring', stiffness: 200, damping: 10 }}
        className="absolute text-amber-500 drop-shadow-sm pointer-events-none"
      >
        <Sun size={18} className="stroke-[2.5px]" />
      </motion.div>

      {/* Moon Icon (Dark Mode) */}
      <motion.div
        initial={false}
        animate={{
          scale: isDark ? 1 : 0.5,
          opacity: isDark ? 1 : 0,
          rotate: isDark ? 0 : 90,
        }}
        transition={{ type: 'spring', stiffness: 200, damping: 10 }}
        className="absolute text-indigo-300 drop-shadow-[0_0_8px_rgba(165,180,252,0.4)] pointer-events-none"
      >
        <Moon size={16} className="stroke-[2.5px] fill-indigo-400/20" />
      </motion.div>

      {/* Ripple effect on click */}
      <motion.div
        key={isDark ? 'dark' : 'light'}
        initial={{ scale: 0, opacity: 0.5 }}
        animate={{ scale: 2, opacity: 0 }}
        transition={{ duration: 0.4 }}
        className={`absolute rounded-full w-full h-full pointer-events-none ${
          isDark ? 'bg-indigo-400/30' : 'bg-amber-400/20'
        }`}
      />
    </button>
  );
}
