import type { CategoryPoint, DailySalesPoint, InventoryMovement } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const inventoryMovements: InventoryMovement[] = [];

export const inventoryStatusDistribution: CategoryPoint[] = [];

export const weeklyStockTrend: DailySalesPoint[] = [];

export const expiryTimeline: { month: string; count: number }[] = [];
