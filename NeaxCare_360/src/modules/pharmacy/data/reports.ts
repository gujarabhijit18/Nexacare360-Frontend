import type { CategoryPoint, DailySalesPoint, MonthlySalesPoint } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const dailySalesReport: DailySalesPoint[] = [];

export const monthlySalesReport: MonthlySalesPoint[] = [];

export const yearlySalesReport: { year: string; revenue: number; loss: number }[] = [];

export const medicineCategoryReport: CategoryPoint[] = [];

export const inventoryReport: { name: string; count: number }[] = [];
