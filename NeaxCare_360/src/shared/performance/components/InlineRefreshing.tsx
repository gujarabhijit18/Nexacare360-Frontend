import React from 'react';
import { Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface InlineRefreshingProps {
  isRefreshing: boolean;
}

export function InlineRefreshing({ isRefreshing }: InlineRefreshingProps) {
  return (
    <AnimatePresence>
      {isRefreshing && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className="flex items-center space-x-2 text-sm text-muted-foreground bg-secondary/50 px-3 py-1 rounded-full absolute top-4 right-4 z-10 shadow-sm"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Refreshing...</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
