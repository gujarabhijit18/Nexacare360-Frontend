import type { Invoice } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const todayDateStr = new Date().toISOString().split('T')[0];

export const pharmacyInvoices: Invoice[] = [
  { id: 'INV-5601', patientName: 'Rohit Sharma', medicines: 'Dolo 650, Azithromycin', totalAmount: 450, paymentMethod: 'UPI', paymentStatus: 'Paid', date: todayDateStr },
  { id: 'INV-5602', patientName: 'Priya Verma', medicines: 'Pantoprazole, ORS', totalAmount: 275, paymentMethod: 'Cash', paymentStatus: 'Pending', date: todayDateStr },
  { id: 'INV-5603', patientName: 'Anita Iyer', medicines: 'Insulin Glargine, Metformin', totalAmount: 1490, paymentMethod: 'Card', paymentStatus: 'Paid', date: '2026-05-26' },
  { id: 'INV-5604', patientName: 'Suresh Menon', medicines: 'Cetirizine', totalAmount: 72, paymentMethod: 'Cash', paymentStatus: 'Paid', date: '2026-05-26' },
];

