import type { CategoryPoint, DailySalesPoint, InventoryMovement } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const inventoryMovements: InventoryMovement[] = [
  { id: 'MOV-001', medicineId: 'MED-001', medicineName: 'Dolo 650 Tablet', type: 'Stock In', quantity: 300, date: '2026-05-20', reference: 'PO-2201' },
  { id: 'MOV-002', medicineId: 'MED-003', medicineName: 'Pantoprazole 40mg', type: 'Stock Out', quantity: 22, date: '2026-05-21', reference: 'RX-884' },
  { id: 'MOV-003', medicineId: 'MED-007', medicineName: 'Amoxicillin 250mg', type: 'Stock Out', quantity: 45, date: '2026-05-21', reference: 'RX-885' },
  { id: 'MOV-004', medicineId: 'MED-008', medicineName: 'Paracetamol Syrup', type: 'Stock Out', quantity: 18, date: '2026-05-22', reference: 'RX-889' },
  { id: 'MOV-005', medicineId: 'MED-005', medicineName: 'Insulin Glargine Pen', type: 'Stock In', quantity: 50, date: '2026-05-23', reference: 'PO-2203' },
  { id: 'MOV-006', medicineId: 'MED-010', medicineName: 'Metformin 500mg', type: 'Stock Out', quantity: 30, date: '2026-05-24', reference: 'RX-893' },
];

export const inventoryStatusDistribution: CategoryPoint[] = [
  { name: 'In Stock', value: 4, color: '#10b981' },
  { name: 'Low Stock', value: 3, color: '#f59e0b' },
  { name: 'Out of Stock', value: 1, color: '#ef4444' },
  { name: 'Expiring Soon', value: 2, color: '#6366f1' },
];

export const weeklyStockTrend: DailySalesPoint[] = [
  { label: 'Mon', sales: 78 },
  { label: 'Tue', sales: 66 },
  { label: 'Wed', sales: 81 },
  { label: 'Thu', sales: 73 },
  { label: 'Fri', sales: 92 },
  { label: 'Sat', sales: 88 },
  { label: 'Sun', sales: 58 },
];

export const expiryTimeline = [
  { month: 'Jun', count: 4 },
  { month: 'Jul', count: 7 },
  { month: 'Aug', count: 5 },
  { month: 'Sep', count: 3 },
  { month: 'Oct', count: 2 },
];
