import { usePatientPortal } from '../context/PatientPortalContext';
import { PatientPageHeader, PrescriptionCard, EmptyState, SkeletonList } from '../components';

export function PatientPrescriptionsPage() {
  const { prescriptions, isLoading } = usePatientPortal();

  if (isLoading) return <SkeletonList count={3} />;

  return (
    <div className="space-y-6">
      <PatientPageHeader title="Prescriptions" subtitle="Your medication history" />
      {prescriptions.length === 0 ? (
        <EmptyState title="No prescriptions" message="You have no prescriptions on record." />
      ) : (
        <div className="space-y-4">
          {prescriptions.map((rx) => (
            <PrescriptionCard key={rx.id} prescription={rx} />
          ))}
        </div>
      )}
    </div>
  );
}
