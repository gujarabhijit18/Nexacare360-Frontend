import type { IcuDevice } from '@/types/icuDevice';
import { DeviceBadge } from './DeviceBadge';
import { Edit2 } from 'lucide-react';

interface BedDeviceInfoProps {
  device: IcuDevice;
  onEdit?: (device: IcuDevice) => void;
}

export function BedDeviceInfo({ device, onEdit }: BedDeviceInfoProps) {
  return (
    <div className="relative z-0 bg-emerald-50/40 border border-emerald-100 rounded-lg p-2.5 space-y-2 min-w-0 overflow-hidden">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[10px] font-black uppercase tracking-wide text-emerald-800 min-w-0 truncate">
          Connected Device
        </span>
        <div className="flex items-center gap-1.5 shrink-0 relative z-10">
          <DeviceBadge connected={device.is_active} />
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(device)}
              className="p-0.5 rounded text-neutral-400 hover:text-indigo-600 transition-colors shrink-0"
              title="Change Device"
            >
              <Edit2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1 text-[10px] font-semibold text-neutral-600 min-w-0 overflow-hidden">
        <div className="flex items-start gap-1.5 min-w-0">
          <span className="text-neutral-400 shrink-0">Serial:</span>
          <span className="font-mono text-neutral-700 min-w-0 break-all" title={device.device_serial}>{device.device_serial}</span>
        </div>
        <div className="flex items-start gap-1.5 min-w-0">
          <span className="text-neutral-400 shrink-0">Name:</span>
          <span className="text-neutral-700 min-w-0 break-all" title={device.name}>{device.name}</span>
        </div>
      </div>
    </div>
  );
}
