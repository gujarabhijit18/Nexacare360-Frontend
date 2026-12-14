import { createContext, type Context } from 'react';

/**
 * Preserves a React Context identity across Vite HMR re-evaluations so mounted
 * providers and hot-reloaded consumers never diverge onto separate Context objects.
 */
export function createHmrSafeContext<T>(key: string, defaultValue: T): Context<T> {
  const sym = Symbol.for(`nexacare.context.${key}`);
  const store = globalThis as typeof globalThis & Record<symbol, Context<T> | undefined>;
  if (!store[sym]) {
    store[sym] = createContext<T>(defaultValue);
  }
  return store[sym]!;
}
