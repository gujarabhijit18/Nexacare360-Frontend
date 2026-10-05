import { useEffect, useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ConnectedDevicesPanel } from '@/components/clinical-monitoring/ConnectedDevicesPanel';
import { PatientVitalsPanel } from '@/components/clinical-monitoring/PatientVitalsPanel';
import { useIcuDevices } from '@/hooks/useIcuDevices';
import { useLiveVitals, useMonitoredBeds } from '@/hooks/useLiveVitals';
import { buildLiveMonitoringKpis, formatVitalsTimestamp } from '@/services/icuVitalsService';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function CmsLiveMonitoringPage() {
  const {
    data: beds = [],
    isLoading: bedsLoading,
    isError: bedsError,
    error: bedsLoadError,
    refetch: refetchBeds,
  } = useMonitoredBeds();
  const { data: devices = [] } = useIcuDevices();
  const [selectedBedId, setSelectedBedId] = useState<number | null>(null);
  const { data: vitals, dataUpdatedAt } = useLiveVitals(selectedBedId);

  const kpis = useMemo(() => buildLiveMonitoringKpis(beds, devices), [beds, devices]);

  useEffect(() => {
    if (beds.length === 0) {
      setSelectedBedId(null);
      return;
    }

    if (selectedBedId == null || !beds.some((bed) => bed.bedId === selectedBedId)) {
      const defaultBed = beds.find((bed) => bed.isOccupied) ?? beds[0];
      setSelectedBedId(defaultBed.bedId);
    }
  }, [beds, selectedBedId]);

  const lastUpdated =
    dataUpdatedAt > 0
      ? new Date(dataUpdatedAt).toLocaleString()
      : vitals?.recorded_at
        ? formatVitalsTimestamp(vitals.recorded_at)
        : new Date().toLocaleString();

  const bedsErrorMessage =
    bedsLoadError instanceof Error ? bedsLoadError.message : 'Failed to load monitored beds';

  return (
    <AIModulePageShell
      title="Live Monitoring"
      subtitle="Real-time vitals — machine streaming for ICU, manual entry for general ward"
      icon={Activity}
      statusLabel={bedsError ? 'API Error' : beds.length > 0 ? 'Live Data' : 'No Beds Linked'}
      lastUpdated={lastUpdated}
      kpis={kpis}
      main={
        <PatientVitalsPanel
          beds={beds}
          bedsLoading={bedsLoading}
          bedsError={bedsError}
          bedsErrorMessage={bedsError ? bedsErrorMessage : undefined}
          onRetryBeds={() => refetchBeds()}
          selectedBedId={selectedBedId}
          onBedChange={setSelectedBedId}
        />
      }
      sidebar={<ConnectedDevicesPanel bedId={selectedBedId} />}
    />
  );
}
