import { Activity, Loader2, Monitor, RefreshCw } from 'lucide-react';
import { DeviceBadge } from '@/components/bed-allocation/DeviceBadge';
import { useIcuDevices } from '@/hooks/useIcuDevices';

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function ICUDeviceList() {
  const { data: devices = [], isLoading, isError, error, refetch, isFetching } = useIcuDevices();

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">
            ICU Connected Devices
          </h3>
          <p className="text-xs text-neutral-500 font-medium mt-1">
            Live devices mapped to ICU beds
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-bold text-neutral-600 hover:bg-neutral-50 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm font-semibold text-neutral-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#5B2D6E]" />
          Loading ICU devices...
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-6 text-center">
          <p className="text-sm font-bold text-rose-700">
            {error instanceof Error ? error.message : 'Failed to load ICU devices'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-xs font-bold text-rose-600 hover:text-rose-800"
          >
            Try again
          </button>
        </div>
      ) : devices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 py-10 text-center">
          <Monitor className="h-8 w-8 text-neutral-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-neutral-600">No ICU devices registered yet</p>
          <p className="text-xs text-neutral-400 mt-1">
            Register devices from Bed Allocation Management
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-neutral-100">
                <th className="pb-3 pr-4 text-[10px] font-black uppercase tracking-wide text-neutral-400">
                  Device
                </th>
                <th className="pb-3 pr-4 text-[10px] font-black uppercase tracking-wide text-neutral-400">
                  Serial
                </th>
                <th className="pb-3 pr-4 text-[10px] font-black uppercase tracking-wide text-neutral-400">
                  Bed
                </th>
                <th className="pb-3 pr-4 text-[10px] font-black uppercase tracking-wide text-neutral-400">
                  Status
                </th>
                <th className="pb-3 text-[10px] font-black uppercase tracking-wide text-neutral-400">
                  Last Seen
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {devices.map((device) => (
                <tr key={device.id} className="group hover:bg-neutral-50/70 transition-colors">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#5B2D6E]/10 text-[#5B2D6E]">
                        <Activity className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-neutral-800">{device.name}</p>
                        <p className="text-[10px] font-mono text-neutral-400">ID: {device.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="text-xs font-mono font-semibold text-neutral-700">
                      {device.device_serial}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center rounded-md bg-neutral-100 px-2 py-1 text-xs font-bold text-neutral-700">
                      {device.bed_name ?? `Bed ${device.bed_id}`}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <DeviceBadge connected={device.is_active} />
                  </td>
                  <td className="py-3">
                    <span className="text-xs font-semibold text-neutral-500">
                      {formatDateTime(device.last_seen_at)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-4 text-[10px] font-semibold text-neutral-400">
            {devices.length} device{devices.length === 1 ? '' : 's'} connected
          </p>
        </div>
      )}
    </div>
  );
}
