export interface Medicine {
  id: string;
  name: string;
  category: string;
  stock: number;
  minStock: number;
  expiryDate: string;
  unitPrice: number;
  demandIndex: number;
}

export const demoMedicines: Medicine[] = [
  { id: 'med-1', name: 'Metoprolol 25mg', category: 'Cardiac', stock: 420, minStock: 200, expiryDate: '2027-03-15', unitPrice: 0.45, demandIndex: 88 },
  { id: 'med-2', name: 'Ibuprofen 400mg', category: 'Pain Relief', stock: 890, minStock: 300, expiryDate: '2026-11-20', unitPrice: 0.12, demandIndex: 72 },
  { id: 'med-3', name: 'Amoxicillin 500mg', category: 'Antibiotic', stock: 156, minStock: 250, expiryDate: '2026-08-10', unitPrice: 0.35, demandIndex: 65 },
  { id: 'med-4', name: 'Insulin Glargine', category: 'Diabetes', stock: 89, minStock: 100, expiryDate: '2026-06-30', unitPrice: 12.5, demandIndex: 91 },
  { id: 'med-5', name: 'Saline IV 1000ml', category: 'IV Fluids', stock: 1200, minStock: 500, expiryDate: '2027-01-01', unitPrice: 2.1, demandIndex: 95 },
];

export const expiryAnalytics = [
  { month: 'Jun', expiring: 8 },
  { month: 'Jul', expiring: 12 },
  { month: 'Aug', expiring: 15 },
  { month: 'Sep', expiring: 6 },
];

export const medicineDemand = [
  { name: 'Metoprolol', demand: 420 },
  { name: 'Ibuprofen', demand: 380 },
  { name: 'Amoxicillin', demand: 290 },
  { name: 'Insulin', demand: 180 },
  { name: 'Saline IV', demand: 520 },
];
