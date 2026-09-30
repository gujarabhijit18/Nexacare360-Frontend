import type { Supplier } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const pharmacySuppliers: Supplier[] = [
  {
    id: 'SUP-101',
    name: 'MedPlus Distributors',
    contact: '+91 98765 12001',
    email: 'ops@medplusdist.in',
    address: 'Andheri East, Mumbai',
    totalOrders: 38,
    status: 'Active',
  },
  {
    id: 'SUP-102',
    name: 'Sun Pharma Supply',
    contact: '+91 98980 44521',
    email: 'sales@sunpharmasupply.in',
    address: 'Satellite Road, Ahmedabad',
    totalOrders: 26,
    status: 'Active',
  },
  {
    id: 'SUP-103',
    name: 'Cipla Trade Links',
    contact: '+91 98220 33211',
    email: 'support@ciplatradelinks.in',
    address: 'Baner, Pune',
    totalOrders: 21,
    status: 'Inactive',
  },
  {
    id: 'SUP-104',
    name: 'Apollo Pharma Hub',
    contact: '+91 98111 54632',
    email: 'orders@apollopharmahub.in',
    address: 'Banjara Hills, Hyderabad',
    totalOrders: 17,
    status: 'Active',
  },
];
