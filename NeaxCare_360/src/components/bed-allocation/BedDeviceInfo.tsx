import type { IcuDevice } from '@/types/icuDevice';
import { DeviceBadge } from './DeviceBadge';
import { Edit2 } from 'lucide-react';

interface BedDeviceInfoProps {
  device: IcuDevice;
  onEdit?: (device: IcuDevice) => void;
}

export function BedDeviceInfo({ device, onEdit }: BedDeviceInfoProps) {
  return (
    <div className="relative bg-emerald-50/40 border border-emerald-100 rounded-lg p-2.5 space-y-2 min-w-0 w-full overflow-hidden">
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="flex flex-col gap-1.5 min-w-0 flex-1 overflow-hidden">
          <span className="text-[10px] font-black uppercase tracking-wide text-emerald-800">
            Connected Device
          </span>
          <DeviceBadge connected={device.is_active} className="w-fit max-w-full" />
        </div>
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(device)}
            className="p-1 rounded text-neutral-400 hover:text-indigo-600 hover:bg-white/80 transition-colors shrink-0 relative z-10"
            title="Change Device"
            aria-label="Change Device"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="space-y-1 text-[10px] font-semibold text-neutral-600 min-w-0">
        <div className="flex items-start gap-1.5 min-w-0">
          <span className="text-neutral-400 shrink-0">Serial:</span>
          <span className="font-mono text-neutral-700 min-w-0 flex-1 break-all" title={device.device_serial}>
            {device.device_serial}
          </span>
        </div>
        <div className="flex items-start gap-1.5 min-w-0">
          <span className="text-neutral-400 shrink-0">Name:</span>
          <span className="text-neutral-700 min-w-0 flex-1 break-all" title={device.name}>
            {device.name}
          </span>
        </div>
      </div>
    </div>
  );
}
