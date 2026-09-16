import { memo, useEffect, useMemo, useState } from 'react';
import { Heart, Droplets, Thermometer, Wind, Gauge, Loader2 } from 'lucide-react';
import { ECGLiveChart } from '@/components/clinical-monitoring/ECGLiveChart';
import { VitalCard } from '@/components/clinical-monitoring/VitalCard';
import { VitalCardSkeleton } from '@/components/clinical-monitoring/VitalCardSkeleton';
import { useLiveVitals } from '@/hooks/useLiveVitals';
import { formatVitalsTimestamp } from '@/services/icuVitalsService';
import {
  getBloodPressureStatus,
  getHeartRateStatus,
  getOverallVitalStatus,
  getRespiratoryRateStatus,
  getSpo2Status,
  getTemperatureStatus,
} from '@/utils/vitalStatus';
import { statusStyles } from '@/data/cms';
import type { MonitoredBedOption } from '@/types/liveVitals';

interface PatientVitalsPanelProps {
  selectedBedId: number | null;
  onBedChange: (bedId: number) => void;
  beds: MonitoredBedOption[];
  bedsLoading?: boolean;
  bedsError?: boolean;
  bedsErrorMessage?: string;
  onRetryBeds?: () => void;
}

function OverallStatusBadge({ hasActiveAlerts }: { hasActiveAlerts: boolean }) {
  const status = getOverallVitalStatus(hasActiveAlerts);
  const style = statusStyles[status];
  const label = hasActiveAlerts ? 'Critical' : 'Normal';

  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${style.bg} ${style.text} ${style.border}`}
    >
      {label}
    </span>
  );
}

export const PatientVitalsPanel = memo(function PatientVitalsPanel({
  selectedBedId,
  onBedChange,
  beds,
  bedsLoading = false,
  bedsError = false,
  bedsErrorMessage,
  onRetryBeds,
}: PatientVitalsPanelProps) {
  const {
    data: vitals,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    dataUpdatedAt,
  } = useLiveVitals(selectedBedId);

  const [ecgBuffer, setEcgBuffer] = useState<number[]>([]);

  useEffect(() => {
    setEcgBuffer([]);
  }, [selectedBedId]);

  useEffect(() => {
    if (!vitals?.ecg_data?.samples?.length) return;

    setEcgBuffer((previous) => {
      const combined = [...previous, ...vitals.ecg_data.samples];
      return combined.slice(-640);
    });
  }, [vitals?.id, vitals?.recorded_at, vitals?.ecg_data?.samples, dataUpdatedAt]);

  const ecgSamples = useMemo(() => {
    if (ecgBuffer.length > 0) return ecgBuffer;
    return vitals?.ecg_data?.samples ?? [];
  }, [ecgBuffer, vitals?.ecg_data?.samples]);

  const selectedBed = beds.find((bed) => bed.bedId === selectedBedId) ?? null;
  const isEmptyVitals =
    isError && error instanceof Error && error.message.includes('No live vitals available');

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">
            Patient Vitals
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Source: <span className="font-semibold">Machine</span> · Refreshes every 2s (ICU)
            {vitals?.recorded_at && (
              <span className="block sm:inline sm:ml-2">
                Reading time: {formatVitalsTimestamp(vitals.recorded_at)}
              </span>
            )}
            {dataUpdatedAt > 0 && (
              <span className="block sm:inline sm:ml-2">
                Last sync: {formatVitalsTimestamp(new Date(dataUpdatedAt).toISOString())}
              </span>
            )}
          </p>
        </div>

        <select
          className="rounded-lg border border-neutral-200 px-3 py-2 text-sm bg-white min-w-[220px]"
          value={selectedBedId ?? ''}
          disabled={bedsLoading || beds.length === 0}
          onChange={(e) => onBedChange(Number(e.target.value))}
        >
          {beds.length === 0 ? (
            <option value="">No monitored beds available</option>
          ) : (
            beds.map((bed) => (
              <option key={bed.bedId} value={bed.bedId}>
                {bed.label}
              </option>
            ))
          )}
        </select>
      </div>

      {selectedBed && (
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          {vitals ? (
            <OverallStatusBadge hasActiveAlerts={vitals.has_active_alerts} />
          ) : (
            <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border bg-neutral-50 text-neutral-500 border-neutral-200">
              Waiting
            </span>
          )}
          <span className="text-xs text-neutral-500">
            {selectedBed.floorName} · {selectedBed.roomName} · machine monitoring
          </span>
          {isFetching && !isLoading && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-neutral-400">
              <Loader2 className="h-3 w-3 animate-spin" />
              Syncing
            </span>
          )}
        </div>
      )}

      {bedsLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <VitalCardSkeleton key={index} />
          ))}
        </div>
      ) : bedsError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-10 text-center">
          <p className="text-sm font-bold text-rose-700">Unable to load monitored beds</p>
          <p className="text-xs text-rose-600 mt-1">
            {bedsErrorMessage ?? 'Check bed allocation API and ICU device registration.'}
          </p>
          {onRetryBeds && (
            <button
              type="button"
              onClick={onRetryBeds}
              className="mt-4 inline-flex items-center rounded-lg bg-white border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
          )}
        </div>
      ) : !selectedBedId ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 py-10 text-center">
          <p className="text-sm font-bold text-neutral-700">No monitored beds available</p>
          <p className="text-xs text-neutral-500 mt-1">
            Assign patients to ICU beds in Bed Allocation, or register ICU monitoring devices for beds.
          </p>
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <VitalCardSkeleton key={index} />
          ))}
        </div>
      ) : isEmptyVitals ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-4 py-10 text-center">
          <p className="text-sm font-bold text-neutral-700">No Live Vitals Available</p>
          <p className="text-xs text-neutral-500 mt-1">
            This bed is not currently connected to an active monitoring device.
          </p>
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-8 text-center">
          <p className="text-sm font-bold text-rose-700">Unable to load live patient vitals</p>
          <p className="text-xs text-rose-600 mt-1">Please check ICU device connectivity.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 inline-flex items-center rounded-lg bg-white border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      ) : vitals ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <VitalCard
              key={`hr-${vitals.id}-${vitals.heart_rate}-${dataUpdatedAt}`}
              label="Heart Rate"
              value={Math.round(vitals.heart_rate)}
              unit="bpm"
              icon={Heart}
              status={getHeartRateStatus(vitals.heart_rate)}
            />
            <VitalCard
              key={`bp-${vitals.id}-${vitals.systolic_bp}-${vitals.diastolic_bp}-${dataUpdatedAt}`}
              label="Blood Pressure"
              value={`${Math.round(vitals.systolic_bp)}/${Math.round(vitals.diastolic_bp)}`}
              unit="mmHg"
              icon={Gauge}
              status={getBloodPressureStatus(vitals.systolic_bp, vitals.diastolic_bp)}
            />
            <VitalCard
              key={`spo2-${vitals.id}-${vitals.spo2}-${dataUpdatedAt}`}
              label="SpO₂"
              value={Math.round(vitals.spo2)}
              unit="%"
              icon={Droplets}
              status={getSpo2Status(vitals.spo2)}
            />
            <VitalCard
              key={`temp-${vitals.id}-${vitals.temperature}-${dataUpdatedAt}`}
              label="Temperature"
              value={vitals.temperature.toFixed(1)}
              unit="°C"
              icon={Thermometer}
              status={getTemperatureStatus(vitals.temperature)}
            />
            <VitalCard
              key={`rr-${vitals.id}-${vitals.respiratory_rate}-${dataUpdatedAt}`}
              label="Resp. Rate"
              value={Math.round(vitals.respiratory_rate)}
              unit="/min"
              icon={Wind}
              status={getRespiratoryRateStatus(vitals.respiratory_rate)}
            />
          </div>

          <ECGLiveChart
            key={`ecg-${selectedBedId}-${ecgSamples.length}`}
            samples={ecgSamples}
            samplingHz={vitals.ecg_data?.sampling_hz ?? 250}
          />
        </div>
      ) : null}
    </div>
  );
});
