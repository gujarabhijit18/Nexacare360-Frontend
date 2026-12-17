import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '@/api/api';
import { getCurrentHospitalSubscription } from '@/api/subscription.api';
import { useApp } from '@/context/AppContext';
import {
  ACCESS_REFRESH_EVENT,
  evaluatePageAccess,
  isSuperAdminRole,
  openAccessSnapshot,
  publishAccessSnapshot,
  subscriptionIsUsable,
  type AccessSnapshot,
  type ClassifiedAccessError,
} from './accessControl';

interface AccessContextValue {
  snapshot: AccessSnapshot;
  refreshAccess: () => Promise<void>;
}

const AccessContext = createContext<AccessContextValue>({
  snapshot: openAccessSnapshot('demo'),
  refreshAccess: async () => undefined,
});

const listFrom = (body: unknown): Record<string, unknown>[] => {
  if (Array.isArray(body)) return body.filter((item) => item && typeof item === 'object') as Record<string, unknown>[];
  const data = (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? data.filter((item) => item && typeof item === 'object') as Record<string, unknown>[] : [];
};

const moduleRows = (body: unknown): Record<string, unknown>[] => {
  const data = (body as { data?: unknown } | null)?.data;
  if (data && typeof data === 'object' && Array.isArray((data as { modules?: unknown }).modules)) {
    return ((data as { modules: unknown[] }).modules).filter((item) => item && typeof item === 'object') as Record<string, unknown>[];
  }
  return listFrom(body);
};

const activeModuleCodes = (body: unknown): string[] => moduleRows(body)
  .filter((item) => {
    const status = String(item.status ?? '').toUpperCase();
    const active = item.is_active !== false && (status === '' || status === 'ACTIVE' || status === 'TRIAL');
    return active;
  })
  .map((item) => String(item.module_code ?? item.code ?? '').trim().toUpperCase())
  .filter(Boolean);

const permissionNames = (body: unknown): string[] => listFrom(body)
  .map((item) => String(item.permission_name ?? item.name ?? '').trim())
  .filter(Boolean);

export function AccessProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();
  const [snapshot, setSnapshot] = useState<AccessSnapshot>({
    ready: false,
    actor: 'hospital_user',
    subscriptionValid: false,
    features: null,
    activeModules: null,
    blockedModules: [],
    permissions: null,
  });

  const refreshAccess = useMemo(() => async () => {
    if (!currentUser || currentUser.authSource === 'demo') {
      const next = openAccessSnapshot('demo');
      setSnapshot(next);
      publishAccessSnapshot(next);
      return;
    }

    const pending: AccessSnapshot = {
      ready: false,
      actor: 'hospital_user',
      subscriptionValid: false,
      features: null,
      activeModules: null,
      blockedModules: [],
      permissions: null,
    };
    setSnapshot((current) => ({ ...pending, blockedModules: current.blockedModules }));

    let actor: AccessSnapshot['actor'] = 'hospital_user';
    let hospitalId: number | null = null;
    let roleId: number | null = null;
    try {
      const { data } = await api.get<{ data?: Record<string, unknown> }>('/auth/me');
      const profile = data?.data ?? {};
      const roleName = String(profile.role_name ?? profile.role ?? currentUser.role ?? '');
      if (isSuperAdminRole(roleName)) actor = 'super_admin';
      const parsedHospital = Number(profile.hospital_id);
      const parsedRole = Number(profile.role_id);
      hospitalId = Number.isFinite(parsedHospital) && parsedHospital > 0 ? parsedHospital : null;
      roleId = Number.isFinite(parsedRole) && parsedRole > 0 ? parsedRole : null;
    } catch {
      if (isSuperAdminRole(currentUser.role)) actor = 'super_admin';
    }

    const subscription = await getCurrentHospitalSubscription().catch(() => null);
    let activeModules: string[] | null = null;
    if (actor !== 'super_admin' && hospitalId) {
      try {
        const { data } = await api.get<unknown>(`/super-admin/hospitals/${hospitalId}/modules`);
        activeModules = activeModuleCodes(data);
      } catch {
        activeModules = null;
      }
    }

    let permissions: string[] | null = null;
    if (roleId) {
      try {
        const { data } = await api.get<unknown>(`/roles/${roleId}/permissions`);
        const names = permissionNames(data);
        permissions = names.length > 0 ? names : null;
      } catch {
        permissions = null;
      }
    }

    setSnapshot((current) => {
      const active = new Set((activeModules ?? []).map((code) => code.toUpperCase()));
      const next: AccessSnapshot = {
        ready: true,
        actor,
        subscriptionValid: actor === 'super_admin' || subscriptionIsUsable(subscription),
        features: actor === 'super_admin' ? 'ALL' : subscription?.features ?? null,
        activeModules,
        blockedModules: current.blockedModules.filter((code) => !active.has(code.toUpperCase())),
        permissions,
      };
      publishAccessSnapshot(next);
      return next;
    });
  }, [currentUser]);

  useEffect(() => {
    void refreshAccess();
  }, [refreshAccess]);

  useEffect(() => {
    const onRestriction = (event: Event) => {
      const detail = (event as CustomEvent<ClassifiedAccessError>).detail;
      if (detail?.kind === 'module' && detail.moduleCode) {
        setSnapshot((current) => {
          const next = {
            ...current,
            blockedModules: Array.from(new Set([...current.blockedModules, detail.moduleCode as string])),
          };
          publishAccessSnapshot(next);
          return next;
        });
      }
      void refreshAccess();
    };
    window.addEventListener(ACCESS_REFRESH_EVENT, onRestriction);
    return () => window.removeEventListener(ACCESS_REFRESH_EVENT, onRestriction);
  }, [refreshAccess]);

  return <AccessContext.Provider value={{ snapshot, refreshAccess }}>{children}</AccessContext.Provider>;
}

export function useAccess() {
  return useContext(AccessContext);
}

export function usePageAccess(pageId: string, roleAllows: boolean) {
  const { snapshot } = useAccess();
  return evaluatePageAccess(pageId, snapshot, roleAllows);
}
