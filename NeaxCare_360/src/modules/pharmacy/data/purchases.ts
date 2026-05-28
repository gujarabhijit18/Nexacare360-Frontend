import type { PurchaseOrder } from '../types';

export const pharmacyPurchases: PurchaseOrder[] = [
  { id: 'PO-2201', supplier: 'MedPlus Distributors', medicineCount: 6, totalAmount: 25800, orderDate: '2026-05-20', deliveryStatus: 'Delivered' },
  { id: 'PO-2202', supplier: 'Sun Pharma Supply', medicineCount: 4, totalAmount: 16450, orderDate: '2026-05-22', deliveryStatus: 'In Transit' },
  { id: 'PO-2203', supplier: 'Lupin Lifecare', medicineCount: 3, totalAmount: 32200, orderDate: '2026-05-24', deliveryStatus: 'Pending' },
  { id: 'PO-2204', supplier: 'Apollo Pharma Hub', medicineCount: 5, totalAmount: 18760, orderDate: '2026-05-25', deliveryStatus: 'Pending' },
];
