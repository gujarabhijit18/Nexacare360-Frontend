import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export type MedicineStatus = 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Expiring Soon' | 'Expired';
export type PrescriptionStatus = 'Approved' | 'Pending' | 'Completed';
export type InvoiceStatus = 'Paid' | 'Pending' | 'Cancelled';

/** Payment statuses supported by the pharmacy invoice API (paid / pending / cancelled). */
export const INVOICE_PAYMENT_STATUS_OPTIONS = ['Paid', 'Pending', 'Cancelled'] as const satisfies readonly InvoiceStatus[];
export type SupplierStatus = 'Active' | 'Inactive';
export type PurchaseStatus = 'Pending' | 'In Transit' | 'Delivered' | 'Ordered' | 'Received' | 'Canceled' | 'Cancelled';

export interface Medicine {
  id: string;
  dbId?: number;
  name: string;
  genericName?: string;
  generic_name?: string;
  sku?: string;
  barcode?: string;
  batchNumber?: string;
  batch_number?: string;
  category: string;
  unit?: string;
  price: number;
  unit_price?: number;
  quantity: number;
  stock_quantity?: number;
  reserved_quantity?: number;
  reservedQuantity?: number;
  available_quantity?: number;
  availableQuantity?: number;
  reorderLevel?: number;
  reorder_level?: number;
  expiryDate: string;
  expiry_date?: string;
  warehouse?: string;
  warehouse_id?: number | string;
  warehouseId?: number | string;
  warehouse_name?: string;
  warehouseName?: string;
  manufacturer?: string;
  supplier?: string;
  imageUrl?: string;
  image_url?: string;
  isActive?: boolean;
  is_active?: boolean;
  description?: string;
  status?: MedicineStatus;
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
  patientId?: number;
  patientName: string;
  doctorName: string;
  date: string;
  medicines: string[];
  notes: string;
  status: PrescriptionStatus;
}

export interface InvoiceItem {
  id?: number | string;
  invoiceId?: number | string;
  medicineId: string;
  medicineName: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
  lineTotal?: number;
  batchNumber?: string | null;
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
  paymentMethod: 'Cash' | 'Card' | 'UPI' | 'Net Banking' | 'Online' | string;
  paymentStatus: InvoiceStatus;
  date: string;
  discount?: number;
  discountPercent?: number;
  taxPercent?: number;
  taxAmount?: number;
  gstAmount?: number;
  items?: InvoiceItem[];
  prescriptionId?: string;
  prescriptionDbId?: number | null;
  notes?: string;
  _offlineSyncStatus?: 'pending' | 'failed';
  _offlineSyncError?: string;
  _requiresReconciliation?: boolean;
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

export type VendorStatus = 'Active' | 'Inactive';
export type VendorType = 'inventory' | 'expense' | 'supplies' | 'services';

export interface PharmacyVendor {
  id: string | number;
  name: string;
  vendor_name?: string;
  vendor_type?: string;
  service_type?: string;
  contact_person?: string;
  contactPerson?: string;
  phone?: string;
  contact?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  gstNumber?: string;
  is_active?: boolean;
  status?: VendorStatus;
  created_at?: string;
  updated_at?: string;
  total_orders?: number;
  totalOrders?: number;
}


export interface PurchasesSummary {
  total_orders?: number;
  pending_orders?: number;
  completed_orders?: number;
  total_spent?: number;
}

export interface PurchaseOrderItem {
  id?: number | string;
  medicineId: string;
  medicineName: string;
  quantity: number;
  price: number;
  lineTotal?: number;
  expiryDate?: string;
}

export interface PurchaseOrder {
  id: string;
  dbId?: number;
  supplierId?: number | string;
  supplier: string;
  medicineCount: number;
  totalAmount: number;
  orderDate: string;
  receivedAt?: string;
  deliveryStatus: PurchaseStatus;
  medicines?: string;
  purchaseNumber?: string;
  expiryDate?: string;
  status?: string;
  notes?: string;
  items?: PurchaseOrderItem[];
  data?: any;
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
  batch_number?: string;
  unit_price?: number;
  price?: number;
}

export interface PharmacyExpirySummary {
  total_medicines: number;
  expired_medicines: number;
  expiring_30_days: number;
  expiring_60_days: number;
  expiring_90_days: number;
}

export interface TopMedicineSale {
  medicine_id?: number | string;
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
  daily_sales?: any[];
  monthly_sales?: any[];
  [key: string]: any;
}

export interface InventoryStatusMix {
  expiring_soon?: number;
  in_stock?: number;
  low_stock?: number;
  out_of_stock?: number;
}

export interface InventoryHealthProgress {
  in_stock?: number;
  low_stock?: number;
  out_of_stock?: number;
  expiring_soon?: number;
}

export interface PharmacyDashboardSummary {
  total_medicines?: number;
  low_stock_alerts?: number;
  expired_alerts?: number;
  today_sales?: number;
  overall_sales?: number;
  total_revenue?: number;
  pending_purchases?: number;
  total_suppliers?: number;
  prescriptions_count?: number;
  inventory_status_mix?: InventoryStatusMix;
  inventory_health_progress?: InventoryHealthProgress;
  [key: string]: any;
}


