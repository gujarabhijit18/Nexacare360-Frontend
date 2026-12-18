import { createContext, useContext } from 'react';
import {
  evaluatePageAccess,
  openAccessSnapshot,
  type AccessSnapshot,
} from './accessControl';

interface AccessContextValue {
  snapshot: AccessSnapshot;
  refreshAccess: () => Promise<void>;
}

export const AccessContext = createContext<AccessContextValue>({
  snapshot: openAccessSnapshot('demo'),
  refreshAccess: async () => undefined,
});

export function useAccess() {
  return useContext(AccessContext);
}

export function usePageAccess(pageId: string, roleAllows: boolean) {
  const { snapshot } = useAccess();
  return evaluatePageAccess(pageId, snapshot, roleAllows);
}
