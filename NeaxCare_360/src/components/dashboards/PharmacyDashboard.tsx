import { PharmacyDashboardPage } from '@/modules/pharmacy/pages/PharmacyDashboardPage';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export function PharmacyDashboard() {
  return <ResponsiveLayout fullWidth padding="none" noOverflow>
<PharmacyDashboardPage />
</ResponsiveLayout>;
}
