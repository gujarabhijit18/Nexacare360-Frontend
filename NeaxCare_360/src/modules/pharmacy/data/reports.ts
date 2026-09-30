import type { CategoryPoint, DailySalesPoint, MonthlySalesPoint } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const dailySalesReport: DailySalesPoint[] = [
  { label: '09:00', sales: 3200 },
  { label: '11:00', sales: 4100 },
  { label: '13:00', sales: 2800 },
  { label: '15:00', sales: 5200 },
  { label: '17:00', sales: 4900 },
  { label: '19:00', sales: 3100 },
];

export const monthlySalesReport: MonthlySalesPoint[] = [
  { month: 'Jan', sales: 112000, profit: 30200 },
  { month: 'Feb', sales: 125000, profit: 33200 },
  { month: 'Mar', sales: 131000, profit: 35700 },
  { month: 'Apr', sales: 128000, profit: 34100 },
  { month: 'May', sales: 139000, profit: 38150 },
  { month: 'Jun', sales: 145000, profit: 40110 },
];

export const yearlySalesReport = [
  { year: '2023', revenue: 1280000, loss: 204000 },
  { year: '2024', revenue: 1435000, loss: 189000 },
  { year: '2025', revenue: 1572000, loss: 176000 },
  { year: '2026', revenue: 1684000, loss: 162000 },
];

export const medicineCategoryReport: CategoryPoint[] = [
  { name: 'Antibiotics', value: 28, color: '#6366f1' },
  { name: 'Analgesics', value: 24, color: '#22c55e' },
  { name: 'Diabetes', value: 18, color: '#f59e0b' },
  { name: 'Pediatric', value: 12, color: '#06b6d4' },
  { name: 'Other', value: 18, color: '#a855f7' },
];

export const inventoryReport = [
  { name: 'In Stock', count: 420 },
  { name: 'Low Stock', count: 96 },
  { name: 'Out of Stock', count: 21 },
  { name: 'Expiring Soon', count: 38 },
];
