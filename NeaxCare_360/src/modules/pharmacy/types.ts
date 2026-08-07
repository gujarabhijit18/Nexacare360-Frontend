export type MedicineStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Expiring Soon' | 'Expired';
export type PrescriptionStatus = 'Approved' | 'Pending' | 'Completed';
export type InvoiceStatus = 'Paid' | 'Pending' | 'Cancelled';
export type SupplierStatus = 'Active' | 'Inactive';
export type PurchaseStatus = 'Pending' | 'In Transit' | 'Delivered' | 'Ordered' | 'Received' | 'Canceled' | 'Cancelled';

export interface Medicine {
  id: string;
  dbId?: number;
  name: string;
  genericName?: string;
  sku?: string;
  barcode?: string;
  category: string;
  unit?: string;
  batchNumber: string;
  expiryDate: string;
  price: number;
  unitCost?: number;
  unit_cost?: number;
  quantity: number;
  reorderLevel?: number;
  supplier: string;
  warehouseId?: number;
  warehouse_id?: number;
  vendorId?: number;
  vendor_id?: number;
  status: MedicineStatus;
  description?: string;
  imageUrl?: string;
  isActive?: boolean;
}

export interface InventoryMovement {
  id: string;
  medicineId: string;
  medicineName: string;
  type: 'Stock In' | 'Stock Out';
  quantity: number;
  date: string;
  reference: string;
}

export interface Prescription {
  id: string;
  dbId?: number;
  patientName: string;
  doctorName: string;
  date: string;
  medicines: string[];
  notes: string;
  status: PrescriptionStatus;
}

export interface InvoiceItem {
  medicineId: string;
  medicineName: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
}

export interface Invoice {
  id: string;
  dbId?: number;
  invoiceNumber?: string;
  patientId?: number | string;
  patientName: string;
  medicines: string;
  subtotal?: number;
  totalAmount: number;
  paidAmount?: number;
  paymentMethod: 'Cash' | 'Card' | 'UPI';
  paymentStatus: InvoiceStatus;
  date: string;
  discount?: number;
  discountPercent?: number;
  taxPercent?: number;
  taxAmount?: number;
  gstAmount?: number;
  items?: InvoiceItem[];
  prescriptionId?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  contactPerson?: string;
  email: string;
  address: string;
  gstNumber?: string;
  totalOrders: number;
  status: SupplierStatus;
}

export interface PurchaseOrder {
  id: string;
  dbId?: number;
  supplier: string;
  medicineCount: number;
  totalAmount: number;
  orderDate: string;
  deliveryStatus: PurchaseStatus;
  medicines?: string;
  purchaseNumber?: string;
  expiryDate?: string;
  status?: string;
  notes?: string;
}

export interface DailySalesPoint {
  label: string;
  sales: number;
}

export interface MonthlySalesPoint {
  month: string;
  sales: number;
  profit: number;
}

export interface CategoryPoint {
  name: string;
  value: number;
  color: string;
}

export interface DailyStockDeduction {
  date: string;
  deduction_quantity: number;
}

export interface MostSellingMedicine {
  medicine_id: number;
  name: string;
  generic_name?: string;
  sku?: string;
  total_sold_quantity: number;
}

export interface DateWiseMedicineItem {
  name: string;
  quantity: number;
}

export interface DateWiseMedicine {
  date: string;
  medicines: DateWiseMedicineItem[];
}

export interface InventoryOverview {
  in_stock_medicines: number;
  low_stock_medicines: number;
  out_of_stock_medicines: number;
  expiring_medicines: number;
  daily_stock_deductions: DailyStockDeduction[];
  most_selling_medicines: MostSellingMedicine[];
  date_wise_medicines: DateWiseMedicine[];
}

export interface LowStockAlertItem {
  medicine_id: number;
  name: string;
  sku: string;
  stock_quantity: number;
  reorder_level: number;
  id?: number | string;
  item_id?: number;
  item_name?: string;
  current_quantity?: number;
  status?: string;
  created_at?: string;
}

export interface ExpiryAlertItem {
  medicine_id: number;
  name: string;
  sku: string;
  expiry_date: string;
  stock_quantity: number;
  days_until_expiry: number;
}

export interface TopMedicineSale {
  medicine_id?: number;
  medicine_name?: string;
  name?: string;
  quantity_sold?: number;
  quantity?: number;
  total_revenue?: number;
  revenue?: number;
  [key: string]: any;
}

export interface SalesReportData {
  period: string;
  total_sales: number;
  invoice_count: number;
  top_medicines: TopMedicineSale[];
}

