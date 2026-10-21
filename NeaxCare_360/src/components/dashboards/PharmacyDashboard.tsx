import { PharmacyDashboardPage } from '@/modules/pharmacy/pages/PharmacyDashboardPage';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';

export function PharmacyDashboard() {
  return (
    <AppThemeProvider>
      <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#030712] text-neutral-900 dark:text-neutral-100 transition-colors">
        <ResponsiveLayout fullWidth padding="none" noOverflow>
          <PharmacyDashboardPage />
        </ResponsiveLayout>
      </div>
    </AppThemeProvider>
  );
}

export { AppTheme, AppThemeProvider };
