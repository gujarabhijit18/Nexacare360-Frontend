import { useState, useEffect } from 'react';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { StaffScheduleManagement } from '@/components/staff/StaffScheduleManagement';
import { listStaffApi } from '@/api/api';
import type { Staff } from '@/api/api';
import { useApp } from '@/context/AppContext';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function StaffSchedulePage() {
  const { currentUser } = useApp();
  const isAdmin = currentUser?.role === 'admin';

  const [staffList, setStaffList] = useState<Staff[]>([]);

  useEffect(() => {
    let isMounted = true;
    listStaffApi({ page: 1, size: 500 })
      .then((res) => {
        if (!isMounted) return;
        const data: any = res?.data || res;
        setStaffList(data?.items ?? []);
      })
      .catch((err) => {
        console.error('Failed to load staff list for schedule page', err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <ResponsiveLayout className="min-h-full space-y-6 bg-emerald-50 text-neutral-800 p-4 md:p-6" fullWidth padding="none">
      <div className="border-b border-neutral-200 pb-4">
        <PageHeader title="Staff Schedule Management" />
        <p className="text-neutral-500 text-sm mt-0.5">
          Admin Portal • Manage weekly availability, time slots, and schedule matrix for staff
        </p>
      </div>

      <StaffScheduleManagement staffList={staffList} isAdmin={isAdmin} />
    </ResponsiveLayout>
  );
}

export default StaffSchedulePage;
