import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  deleteDevice,
  getDeviceByBed,
  listDevices,
  registerDevice,
  updateDevice,
} from '@/services/icuDeviceService';
import type {
  IcuDevice,
  RegisterIcuDevicePayload,
  UpdateIcuDevicePayload,
} from '@/types/icuDevice';

export const BED_ALLOCATION_QUERY_KEY = ['bed-allocation'] as const;
export const ICU_DEVICES_QUERY_KEY = [...BED_ALLOCATION_QUERY_KEY, 'icu-devices'] as const;

export function useIcuDevices() {
  return useQuery({
    queryKey: ICU_DEVICES_QUERY_KEY,
    queryFn: listDevices,
  });
}

export function useIcuDeviceMap() {
  const query = useIcuDevices();

  const devicesByBedMap = useMemo(() => {
    const map = new Map<string, IcuDevice[]>();
    (query.data ?? []).forEach((device) => {
      const bedId = String(device.bed_id);
      const existing = map.get(bedId) ?? [];
      map.set(bedId, [...existing, device]);
    });
    return map;
  }, [query.data]);

  return { ...query, devicesByBedMap };
}

export function useGetDeviceByBed(bedId: number | string | null, enabled = true) {
  return useQuery({
    queryKey: [...ICU_DEVICES_QUERY_KEY, 'bed', String(bedId)],
    queryFn: () => getDeviceByBed(bedId as number | string),
    enabled: enabled && bedId != null,
  });
}

function invalidateBedAllocationDevices(queryClient: ReturnType<typeof useQueryClient>) {
  return queryClient.invalidateQueries({ queryKey: BED_ALLOCATION_QUERY_KEY });
}

export function useRegisterDevice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RegisterIcuDevicePayload) => registerDevice(payload),
    onSuccess: () => invalidateBedAllocationDevices(queryClient),
  });
}

export function useRegisterDevices() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payloads: RegisterIcuDevicePayload[]) => {
      const results = await Promise.all(payloads.map((payload) => registerDevice(payload)));
      return results;
    },
    onSuccess: () => invalidateBedAllocationDevices(queryClient),
  });
}

export function useUpdateDevice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      deviceId,
      payload,
    }: {
      deviceId: number | string;
      payload: UpdateIcuDevicePayload;
    }) => updateDevice(deviceId, payload),
    onSuccess: () => invalidateBedAllocationDevices(queryClient),
  });
}

export function useDeleteDevice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (deviceId: number | string) => deleteDevice(deviceId),
    onSuccess: () => invalidateBedAllocationDevices(queryClient),
  });
}
