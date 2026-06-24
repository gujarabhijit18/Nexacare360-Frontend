import { memo } from 'react';
import { Loader2 } from 'lucide-react';
import { useIcuDevicesByBed } from '@/hooks/useLiveVitals';

interface ConnectedDevicesPanelProps {
  bedId: number | null;
}

export const ConnectedDevicesPanel = memo(function ConnectedDevicesPanel({
  bedId,
}: ConnectedDevicesPanelProps) {
  const { data: devices = [], isLoading, isError, refetch, isFetching } = useIcuDevicesByBed(bedId);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
          Connected Devices
        </h3>
        {isFetching && !isLoading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-14 rounded-xl bg-slate-50 animate-pulse border border-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-4 text-center">
          <p className="text-xs font-semibold text-rose-700">Unable to load connected devices</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 text-[10px] font-bold text-rose-600 hover:text-rose-800"
          >
            Retry
          </button>
        </div>
      ) : devices.length === 0 ? (
        <p className="text-xs text-slate-500">No devices registered for this bed.</p>
      ) : (
        <div className="space-y-2">
          {devices.map((device) => (
            <div
              key={device.id}
              className="flex justify-between items-center p-3 rounded-xl bg-slate-50 border border-slate-100"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{device.name}</p>
                <p className="text-[10px] text-slate-500 font-mono truncate">{device.device_serial}</p>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                  device.is_active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {device.is_active ? 'Online' : 'Offline'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});
