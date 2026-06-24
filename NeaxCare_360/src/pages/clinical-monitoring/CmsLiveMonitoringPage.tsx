import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ConnectedDevicesPanel } from '@/components/clinical-monitoring/ConnectedDevicesPanel';
import { PatientVitalsPanel } from '@/components/clinical-monitoring/PatientVitalsPanel';
import { liveMonitoringKpis } from '@/data/cms';
import { useLiveVitals, useMonitoredBeds } from '@/hooks/useLiveVitals';
import { formatVitalsTimestamp } from '@/services/icuVitalsService';

export function CmsLiveMonitoringPage() {
  const { data: beds = [], isLoading: bedsLoading } = useMonitoredBeds();
  const [selectedBedId, setSelectedBedId] = useState<number | null>(null);
  const { data: vitals, dataUpdatedAt } = useLiveVitals(selectedBedId);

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

  return (
    <AIModulePageShell
      title="Live Monitoring"
      subtitle="Real-time vitals — machine streaming for ICU, manual entry for general ward"
      icon={Activity}
      statusLabel="WebSocket Ready"
      lastUpdated={lastUpdated}
      kpis={liveMonitoringKpis}
      main={
        <PatientVitalsPanel
          beds={beds}
          bedsLoading={bedsLoading}
          selectedBedId={selectedBedId}
          onBedChange={setSelectedBedId}
        />
      }
      sidebar={<ConnectedDevicesPanel bedId={selectedBedId} />}
    />
  );
}
