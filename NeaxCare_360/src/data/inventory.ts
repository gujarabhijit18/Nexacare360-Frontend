export interface InventoryItem {
  id: string;
  name: string;
  sku?: string;
  barcode?: string;
  category: 'Pharmaceuticals' | 'Surgical Supplies' | 'Lab Reagents' | 'PPE & Safety' | 'General Equipment' | string;
  quantity: number;
  minRequired: number;
  unit: string;
  expiryDate?: string;
  pricePerUnit: number;
  supplier: string;
  warehouse?: string;
  department?: string;
  warehouse_id?: number;
  vendor_id?: number;
  department_id?: number;
  description?: string;
  is_active?: boolean;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Expired' | string;
}

export const demoInventory: InventoryItem[] = [
  {
    id: 'INV-101',
    name: 'Amoxicillin 500mg',
    category: 'Pharmaceuticals',
    quantity: 1450,
    minRequired: 300,
    unit: 'Tablets',
    expiryDate: '2027-10-15',
    pricePerUnit: 0.12,
    supplier: 'Pfizer Distribution',
    status: 'In Stock'
  },
  {
    id: 'INV-102',
    name: 'Lisinopril 10mg',
    category: 'Pharmaceuticals',
    quantity: 180,
    minRequired: 200,
    unit: 'Tablets',
    expiryDate: '2026-09-01',
    pricePerUnit: 0.25,
    supplier: 'Novartis Logistics',
    status: 'Low Stock'
  },
  {
    id: 'INV-103',
    name: 'Disposable Syringes 5ml',
    category: 'Surgical Supplies',
    quantity: 2500,
    minRequired: 500,
    unit: 'Units',
    expiryDate: '2029-04-20',
    pricePerUnit: 0.08,
    supplier: 'Becton Dickinson Corp',
    status: 'In Stock'
  },
  {
    id: 'INV-104',
    name: 'COVID-19 Rapid Test Kits',
    category: 'Lab Reagents',
    quantity: 45,
    minRequired: 150,
    unit: 'Kits',
    expiryDate: '2026-06-30',
    pricePerUnit: 4.50,
    supplier: 'Abbott Diagnostics',
    status: 'Low Stock'
  },
  {
    id: 'INV-105',
    name: 'N95 Respirator Masks',
    category: 'PPE & Safety',
    quantity: 0,
    minRequired: 300,
    unit: 'Masks',
    expiryDate: '2028-11-12',
    pricePerUnit: 1.20,
    supplier: '3M Health Division',
    status: 'Out of Stock'
  },
  {
    id: 'INV-106',
    name: 'Insulin Glargine 100 U/mL',
    category: 'Pharmaceuticals',
    quantity: 320,
    minRequired: 100,
    unit: 'Vials',
    expiryDate: '2026-05-01',
    pricePerUnit: 18.50,
    supplier: 'Sanofi Aventis',
    status: 'Expired'
  },
  {
    id: 'INV-107',
    name: 'Propofol Injectable 10mg/mL',
    category: 'Pharmaceuticals',
    quantity: 85,
    minRequired: 50,
    unit: 'Ampoules',
    expiryDate: '2026-12-10',
    pricePerUnit: 8.75,
    supplier: 'Fresenius Kabi',
    status: 'In Stock'
  },
  {
    id: 'INV-108',
    name: 'Surgical Gloves Sterile (Size 7.5)',
    category: 'Surgical Supplies',
    quantity: 1200,
    minRequired: 400,
    unit: 'Pairs',
    expiryDate: '2029-02-15',
    pricePerUnit: 0.45,
    supplier: 'Ansell Healthcare',
    status: 'In Stock'
  }
];

export const inventorySuppliers = [
  { id: 'SPL-01', name: 'Pfizer Distribution', contact: 'orders@pfizer.com', status: 'Approved', activeOrders: 3 },
  { id: 'SPL-02', name: 'Novartis Logistics', contact: 'novartis.supply@logistics.net', status: 'Approved', activeOrders: 1 },
  { id: 'SPL-03', name: 'Becton Dickinson Corp', contact: 'bd.support@bd.com', status: 'Approved', activeOrders: 0 },
  { id: 'SPL-04', name: '3M Health Division', contact: 'order.masks@3m.com', status: 'Under Review', activeOrders: 2 },
  { id: 'SPL-05', name: 'Abbott Diagnostics', contact: 'abbott.kits@abbott.com', status: 'Approved', activeOrders: 1 }
];
