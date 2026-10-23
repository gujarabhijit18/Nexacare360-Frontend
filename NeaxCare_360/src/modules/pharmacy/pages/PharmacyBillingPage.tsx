import { useMemo, useState, useEffect } from 'react';
import { Plus, Trash2, AlertCircle, AlertOctagon, AlertTriangle, X, Download, Loader2, Receipt, Edit2, Eye, CheckCircle2, Code, FileText, ChevronDown, ChevronUp, Printer, Sparkles, IndianRupee, Clock, RefreshCw, Search, Filter, RotateCcw, Calendar, Pill, Check, Copy, MessageSquare, ClipboardList, Send, ArrowRight, ShieldCheck, Tag } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, InvoiceModal, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { INVOICE_PAYMENT_STATUS_OPTIONS, type InvoiceItem, type Invoice, type InvoiceStatus } from '../types';
import { getApiErrorMessage, getInvoiceByIdApi, downloadPharmacyInvoiceApi, hasApiAccessToken, dispensePrescriptionApi, getPrescriptionApi, listPrescriptionsApi } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { StatCard } from '@/components/cards/StatCard';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface DispenseResponseBodyUI {
  dispenseId: string;
  prescriptionId: string;
  invoiceId: string;
  patientName: string;
  doctorName: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  dispensedAt: string;
  notes: string;
  items: Array<{
    medicineId: string;
    medicineName: string;
    unitPrice: number;
    quantity: number;
    totalPrice: number;
    batchNo: string;
    expiryDate: string;
  }>;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  rawResponse: any;
}

function parseDispenseResponseBody(resBody: any, fallbackForm: any): DispenseResponseBodyUI {
  if (!resBody || typeof resBody !== 'object') {
    return {
      dispenseId: `DISP-${fallbackForm.prescriptionId || Date.now()}`,
      prescriptionId: fallbackForm.prescriptionId || 'N/A',
      invoiceId: `INV-${Date.now()}`,
      patientName: fallbackForm.patientName || 'Patient',
      doctorName: 'Dr. Attending Physician',
      status: 'DISPENSED',
      paymentStatus: fallbackForm.paymentStatus || 'Paid',
      paymentMethod: fallbackForm.paymentMethod || 'Cash',
      dispensedAt: new Date().toLocaleString('en-IN'),
      notes: `Dispensed invoice for ${fallbackForm.patientName}`,
      items: (fallbackForm.items || []).map((it: any) => ({
        medicineId: it.medicineId || 'MED-1',
        medicineName: it.medicineName || 'Medicine',
        unitPrice: Number(it.unitPrice || 0),
        quantity: Number(it.quantity || 1),
        totalPrice: Number(it.unitPrice || 0) * Number(it.quantity || 1),
        batchNo: 'BATCH-2026-A',
        expiryDate: '2027-12-31',
      })),
      subtotal: fallbackForm.subtotal || 0,
      discountAmount: fallbackForm.discountVal || 0,
      taxAmount: fallbackForm.taxVal || 0,
      totalAmount: fallbackForm.total || 0,
      paidAmount: fallbackForm.total || 0,
      rawResponse: resBody || { success: true, message: 'Prescription dispensed successfully' },
    };
  }

  const dispenseId = String(
    resBody.id || resBody.dispense_id || resBody.prescription_id || fallbackForm.prescriptionId || `DISP-${Date.now()}`
  );
  const prescriptionId = String(
    resBody.prescription_id || resBody.prescriptionId || fallbackForm.prescriptionId || dispenseId
  );
  const invoiceId = String(
    resBody.invoice_id || resBody.invoice_number || resBody.invoiceNo || resBody.invoice?.id || `INV-${Date.now()}`
  );

  const rawPatient = resBody.patient_name || resBody.patientName || resBody.patient?.name || fallbackForm.patientName;
  const cleanPatientName = String(rawPatient || 'Patient').replace(/\s*\(?#\d+\)?/g, '').trim();

  const rawDoctor = resBody.doctor_name || resBody.doctorName || resBody.doctor?.name || resBody.prescribed_by_name;
  const doctorName = String(rawDoctor || 'Dr. Attending Physician').trim();

  const status = String(resBody.status || resBody.dispense_status || resBody.state || 'DISPENSED').toUpperCase();
  const paymentStatus = String(
    resBody.payment_status || resBody.paymentStatus || fallbackForm.paymentStatus || 'Paid'
  );
  const paymentMethod = String(
    resBody.payment_mode || resBody.payment_method || resBody.paymentMethod || fallbackForm.paymentMethod || 'Cash'
  );

  const notes = String(resBody.notes || resBody.remarks || `Dispensed prescription #${prescriptionId}`);
  const dispensedAt = resBody.dispensed_at || resBody.updated_at || resBody.created_at
    ? new Date(resBody.dispensed_at || resBody.updated_at || resBody.created_at).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  const rawItems = Array.isArray(resBody.items)
    ? resBody.items
    : (Array.isArray(resBody.medicines)
        ? resBody.medicines
        : (Array.isArray(resBody.dispensed_items)
            ? resBody.dispensed_items
            : null));

  let itemsList: DispenseResponseBodyUI['items'] = [];
  if (rawItems && rawItems.length > 0) {
    itemsList = rawItems.map((it: any, idx: number) => {
      const medName = typeof it === 'string' ? it : (it.medicine_name || it.medicineName || it.name || `Medicine #${it.medicine_id || idx + 1}`);
      const qty = Number(it.quantity || it.qty || 1);
      const uPrice = Number(it.unit_price || it.unitPrice || it.price || fallbackForm.items?.[idx]?.unitPrice || 0);
      const lTotal = Number(it.line_total || it.total_price || it.totalPrice || (uPrice * qty));
      const batchNo = String(it.batch_no || it.batchNo || it.batch || 'BATCH-2026-A');
      const expiryDate = String(it.expiry_date || it.expiryDate || '2027-12-31');

      return {
        medicineId: String(it.medicine_id || it.medicineId || `MED-${idx + 1}`),
        medicineName: medName,
        unitPrice: uPrice,
        quantity: qty,
        totalPrice: lTotal,
        batchNo,
        expiryDate,
      };
    });
  } else {
    itemsList = (fallbackForm.items || []).map((it: any) => ({
      medicineId: it.medicineId || 'MED-1',
      medicineName: it.medicineName || 'Medicine',
      unitPrice: Number(it.unitPrice || 0),
      quantity: Number(it.quantity || 1),
      totalPrice: Number(it.unitPrice || 0) * Number(it.quantity || 1),
      batchNo: 'BATCH-2026-A',
      expiryDate: '2027-12-31',
    }));
  }

  const computedSubtotal = itemsList.reduce((sum, item) => sum + item.totalPrice, 0);
  const resSubtotal = Number(resBody.subtotal ?? resBody.sub_total ?? computedSubtotal);
  const discountAmount = Number(resBody.discount_amount ?? resBody.discount ?? fallbackForm.discountVal ?? 0);
  const taxAmount = Number(resBody.tax_amount ?? resBody.tax ?? fallbackForm.taxVal ?? 0);
  const totalAmount = Number(resBody.total_amount ?? resBody.totalAmount ?? Math.max(0, resSubtotal + taxAmount - discountAmount));
  const paidAmount = Number(resBody.paid_amount ?? resBody.paidAmount ?? totalAmount);

  return {
    dispenseId,
    prescriptionId,
    invoiceId,
    patientName: cleanPatientName,
    doctorName,
    status,
    paymentStatus,
    paymentMethod,
    dispensedAt,
    notes,
    items: itemsList,
    subtotal: resSubtotal,
    discountAmount,
    taxAmount,
    totalAmount,
    paidAmount,
    rawResponse: resBody,
  };
}

function generatePharmacyInvoicePdf(
  invoice: Invoice,
  itemsList: Array<{ medicineId: string; medicineName: string; unitPrice: number; quantity: number }>,
  subtotalVal: number,
  taxVal: number,
  discountVal: number,
  finalAmountVal: number
): Blob {
  const cleanPatientName = (invoice.patientName || 'Patient').replace(/\s*\(?#\d+\)?/g, '').trim();
  const sanitize = (text: string | number | undefined) => String(text || '').replace(/[\(\)\\]/g, '\\$&');

  const pdfStreamParts: string[] = [
    'BT',
    '/F1 16 Tf',
    '50 740 Td',
    '(NEXACARE AI 360 - PHARMACY INVOICE) Tj',
    '/F2 9 Tf',
    '0 -18 Td',
    '(NexaCare Hospital Wing B, Floor 1 | Contact: info@nexacare360.com) Tj',
    '/F1 11 Tf',
    '0 -30 Td',
    '(INVOICE INFORMATION) Tj',
    '/F2 9 Tf',
    '0 -16 Td',
    `(${sanitize(`Invoice Number: ${invoice.id}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Date: ${invoice.date || new Date().toISOString().split('T')[0]}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Patient Name: ${cleanPatientName}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Payment Status: ${invoice.paymentStatus}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Payment Method: ${invoice.paymentMethod || 'Cash'}`)}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    '(MEDICINE ITEMS BILLED) Tj',
    '/F2 9 Tf',
  ];

  itemsList.forEach((item, idx) => {
    const name = sanitize(item.medicineName);
    const qty = item.quantity;
    const price = Number(item.unitPrice).toFixed(2);
    const total = (item.unitPrice * item.quantity).toFixed(2);
    pdfStreamParts.push('0 -15 Td');
    pdfStreamParts.push(`(${sanitize(`${idx + 1}. ${name} | Qty: ${qty} | Unit Price: Rs. ${price} | Total: Rs. ${total}`)}) Tj`);
  });

  pdfStreamParts.push(
    '/F1 10 Tf',
    '0 -25 Td',
    `(${sanitize(`Subtotal: Rs. ${subtotalVal.toFixed(2)}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Tax (${invoice.taxPercent ?? 0}%): Rs. ${taxVal.toFixed(2)}`)}) Tj`,
    '0 -14 Td',
    `(${sanitize(`Discount: -Rs. ${discountVal.toFixed(2)}`)}) Tj`,
    '/F1 12 Tf',
    '0 -18 Td',
    `(${sanitize(`GRAND TOTAL: Rs. ${finalAmountVal.toFixed(2)}`)}) Tj`,
    '/F2 9 Tf',
    '0 -30 Td',
    '(Thank you for choosing NexaCare AI Pharmacy. Computer-generated invoice.) Tj',
    'ET'
  );

  const streamText = pdfStreamParts.join('\n');
  const streamLength = streamText.length;

  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>
endobj
4 0 obj
<< /Length ${streamLength} >>
stream
${streamText}
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
endobj
6 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 7
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000244 00000 n
0000000300 00000 n
0000000375 00000 n
trailer
<< /Size 7 /Root 1 0 R >>
startxref
445
%%EOF`;

  return new Blob([pdfContent], { type: 'application/pdf' });
}

function handlePrintInvoice(invoice: Invoice) {
  const itemsList = invoice.items && invoice.items.length > 0 ? invoice.items : (() => {
    const parts = (invoice.medicines || '').split(',').map((m) => m.trim()).filter(Boolean);
    if (parts.length === 0) {
      return [{ medicineId: 'M-1', medicineName: 'Pharmacy Medicine Invoice', unitPrice: invoice.totalAmount || 100, quantity: 1 }];
    }
    return parts.map((part, idx) => {
      const match = part.match(/(.+?)\s*\((\d+)\)/);
      return {
        medicineId: `M-${idx}`,
        medicineName: match ? match[1] : part,
        unitPrice: 100,
        quantity: match ? Number(match[2]) : 1,
      };
    });
  })();

  const subtotalVal = itemsList.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const discountVal = invoice.discount ?? 0;
  const taxPercentVal = invoice.taxPercent ?? 0;
  const taxVal = (subtotalVal * taxPercentVal) / 100;
  const finalAmountVal = invoice.totalAmount || (subtotalVal + taxVal - discountVal);

  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <title>Invoice - ${invoice.id}</title>
  <style>
    body { font-family: sans-serif; padding: 20px; color: #1e293b; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 15px; }
    h1 { color: #4f46e5; margin: 0; font-size: 22px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
    th { background: #f8fafc; font-size: 12px; }
    .text-right { text-align: right; }
    .totals { margin-top: 20px; float: right; width: 250px; }
    .grand-total { font-weight: bold; color: #059669; font-size: 16px; border-top: 2px solid #059669; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>NexaCare AI 360 - Pharmacy</h1>
      <p style="margin: 4px 0; font-size: 12px; color: #64748b;">Hospital Wing B, Floor 1 | info@nexacare360.com</p>
    </div>
    <div style="text-align: right;">
      <h2 style="margin: 0; font-size: 18px;">INVOICE</h2>
      <p style="margin: 4px 0; font-size: 12px;">No: ${invoice.id}</p>
      <p style="margin: 4px 0; font-size: 12px;">Date: ${invoice.date}</p>
    </div>
  </div>
  <div style="margin-top: 15px; font-size: 13px;">
    <p><strong>Patient Name:</strong> ${(invoice.patientName || '').replace(/\s*\(?#\d+\)?/g, '').trim()}</p>
    <p><strong>Payment Status:</strong> ${invoice.paymentStatus} | <strong>Payment Method:</strong> ${invoice.paymentMethod || 'Cash'}</p>
  </div>
  <table>
    <thead>
      <tr>
        <th>Medicine</th>
        <th class="text-right">Unit Price</th>
        <th class="text-right">Qty</th>
        <th class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${itemsList.map((it) => `
        <tr>
          <td>${it.medicineName}</td>
          <td class="text-right">Rs. ${Number(it.unitPrice).toFixed(2)}</td>
          <td class="text-right">${it.quantity}</td>
          <td class="text-right">Rs. ${(it.unitPrice * it.quantity).toFixed(2)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>
  <div class="totals">
    <p>Subtotal: <span style="float: right;">Rs. ${subtotalVal.toFixed(2)}</span></p>
    <p>Tax (${taxPercentVal}%): <span style="float: right;">Rs. ${taxVal.toFixed(2)}</span></p>
    <p>Discount: <span style="float: right;">-Rs. ${discountVal.toFixed(2)}</span></p>
    <p class="grand-total">Grand Total: <span style="float: right;">Rs. ${finalAmountVal.toFixed(2)}</span></p>
  </div>
  <script>
    window.onload = function() { window.print(); }
  </script>
</body>
</html>
  `;

  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.write(htmlContent);
    printWin.document.close();
  }
}

function getMedicineExpiryDetails(medicine: any): {
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysLeft: number | null;
  formattedExpiryDate: string;
} {
  if (!medicine) {
    return { isExpired: false, isExpiringSoon: false, daysLeft: null, formattedExpiryDate: '' };
  }

  const rawExpiry = medicine.expiryDate || medicine.expiry_date || medicine.expiry || medicine.exp_date;
  let isExpired = false;
  let isExpiringSoon = false;
  let daysLeft: number | null = null;
  let formattedExpiryDate = '';

  if (rawExpiry && rawExpiry !== '-' && rawExpiry !== '—' && rawExpiry !== 'N/A') {
    const expDate = new Date(rawExpiry);
    if (!isNaN(expDate.getTime())) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      expDate.setHours(0, 0, 0, 0);

      const diffTime = expDate.getTime() - today.getTime();
      daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      formattedExpiryDate = expDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

      if (daysLeft <= 0) {
        isExpired = true;
      } else if (daysLeft <= 30) {
        isExpiringSoon = true;
      }
    } else {
      formattedExpiryDate = String(rawExpiry);
    }
  } else if (medicine.expiryDate) {
    formattedExpiryDate = String(medicine.expiryDate);
  }

  const status = String(medicine.status || '').toLowerCase();
  if (status === 'expired') isExpired = true;
  if (status === 'expiring soon' || status === 'expiring_soon') isExpiringSoon = true;

  return { isExpired, isExpiringSoon, daysLeft, formattedExpiryDate };
}

export function PharmacyBillingPage() {
  const { medicines, invoices, addInvoice, updateInvoice, deleteInvoice, patients, prescriptions, completePrescription, loadAllData } = usePharmacy();
  const location = useLocation();
  const { toast } = useToast();

  const [downloadingId, setDownloadingId] = useState<string | number | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [downloadInvoiceId, setDownloadInvoiceId] = useState('');

  // Edit Invoice state
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editPatientName, setEditPatientName] = useState('');
  const [editTotalAmount, setEditTotalAmount] = useState<number | ''>('');
  const [editDiscount, setEditDiscount] = useState<number | ''>('');
  const [editTaxPercent, setEditTaxPercent] = useState<number | ''>(0);
  const [editPaymentStatus, setEditPaymentStatus] = useState<'Paid' | 'Pending' | 'Cancelled'>('Paid');
  const [editPaymentMethod, setEditPaymentMethod] = useState<'Cash' | 'Card' | 'UPI'>('Cash');
  const [editItems, setEditItems] = useState<InvoiceItem[]>([]);

  // View Particular Invoice Details state
  const [viewingInvoice, setViewingInvoice] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Invoice Filters state (Swagger API params: patient_name, status, date)
  const [filterPatientName, setFilterPatientName] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterDate, setFilterDate] = useState('');

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Patient Name Filter (case-insensitive search)
      if (filterPatientName.trim()) {
        const query = filterPatientName.trim().toLowerCase();
        const pName = String(inv.patientName || '').toLowerCase();
        if (!pName.includes(query)) return false;
      }

      // Status Filter (PAID, PENDING, CANCELLED/REFUNDED)
      if (filterStatus && filterStatus !== 'ALL') {
        const invStatus = String(inv.paymentStatus || (inv as any).payment_status || (inv as any).status || '').toUpperCase();
        const targetStatus = filterStatus.toUpperCase();
        if (targetStatus === 'CANCELLED') {
          if (invStatus !== 'CANCELLED' && invStatus !== 'REFUNDED') return false;
        } else {
          if (invStatus !== targetStatus) return false;
        }
      }

      // Date Filter (YYYY-MM-DD matching invoice date)
      if (filterDate) {
        const invDate = String(inv.date || '').trim();
        if (!invDate.startsWith(filterDate)) return false;
      }

      return true;
    });
  }, [invoices, filterPatientName, filterStatus, filterDate]);

  const hasActiveFilters = Boolean(filterPatientName.trim() || (filterStatus && filterStatus !== 'ALL') || filterDate);

  const handleClearFilters = () => {
    setFilterPatientName('');
    setFilterStatus('ALL');
    setFilterDate('');
  };

  useOverlayScrollLockAny(!!editingInvoice, !!viewingInvoice);

  useEffect(() => {
    // Context handles loading data on page navigation
  }, []);

  const handleStartEdit = (invoice: Invoice) => {
    setEditingInvoice(invoice);
    setEditPatientName(invoice.patientName);
    setEditTotalAmount(invoice.totalAmount);
    setEditDiscount(invoice.discount ?? 0);
    const rawStatus = String(invoice.paymentStatus || (invoice as any).payment_status || (invoice as any).status || 'Paid').toLowerCase();
    const normalizedStatus: 'Paid' | 'Pending' | 'Cancelled' = rawStatus === 'paid' ? 'Paid' : rawStatus === 'cancelled' ? 'Cancelled' : 'Pending';
    setEditPaymentStatus(normalizedStatus);

    const rawMethod = String(invoice.paymentMethod || (invoice as any).payment_method || (invoice as any).payment_mode || 'Cash').toLowerCase();
    const normalizedMethod: 'Cash' | 'Card' | 'UPI' = rawMethod.includes('card') ? 'Card' : rawMethod.includes('upi') ? 'UPI' : 'Cash';
    setEditPaymentMethod(normalizedMethod);

    const initialEditItems = invoice.items && invoice.items.length > 0 ? invoice.items : (() => {
      const parts = (invoice.medicines || '').split(',').map((m) => m.trim()).filter(Boolean);
      return parts.map((part, idx) => {
        const match = part.match(/(.+?)\s*\((\d+)\)/);
        const medicineName = match ? match[1] : part;
        const quantity = match ? Number(match[2]) : 1;
        const med = medicines.find((m) => m.name.toLowerCase() === medicineName.toLowerCase());
        return {
          medicineId: med?.id || (medicines.length > 0 ? medicines[0].id : `M-${idx}`),
          medicineName: med?.name || medicineName,
          unitPrice: med?.price || 100,
          quantity,
        };
      });
    })();

    setEditItems(initialEditItems);
  };

  useEffect(() => {
    if (!editingInvoice) return;
    const subtotal = editItems.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1), 0);
    const tax = (subtotal * Number(editTaxPercent || 0)) / 100;
    const discount = Number(editDiscount || 0);
    const calcTotal = Math.max(0, subtotal + tax - discount);
    setEditTotalAmount(Number(calcTotal.toFixed(2)));
  }, [editItems, editTaxPercent, editDiscount, editingInvoice]);

  const handleDeleteInvoice = async (invoice: Invoice) => {
    if (!window.confirm(`Are you sure you want to delete invoice ${invoice.id}?`)) {
      return;
    }
    try {
      await deleteInvoice(invoice.id);
      toast.success(`Invoice ${invoice.id} deleted successfully`);
    } catch (err) {
      showApiError(err, 'Failed to delete invoice');
    }
  };

  const resolveInvoiceDbId = (invoice: Invoice): number | undefined => {
    if (invoice.dbId && Number(invoice.dbId) < 1000000000000) return invoice.dbId;
    const matched = invoices.find((inv) => inv.id === invoice.id);
    if (matched?.dbId && Number(matched.dbId) < 1000000000000) return matched.dbId;
    const invMatch = String(invoice.id).match(/INV-(\d+)/i);
    if (invMatch) {
      const derived = Number(invMatch[1]) - 5600;
      if (derived > 0 && derived < 1000000000000) return derived;
    }
    const numeric = Number(String(invoice.id).replace(/\D/g, ''));
    return (numeric > 0 && numeric < 1000000000000) ? numeric : undefined;
  };

  const handleViewParticularDetails = async (invoice: Invoice) => {
    setLoadingDetails(true);
    const initialItems = invoice.items && invoice.items.length > 0 ? invoice.items : (() => {
      const parts = (invoice.medicines || '').split(',').map((m) => m.trim()).filter(Boolean);
      return parts.map((part, idx) => {
        const match = part.match(/(.+?)\s*\((\d+)\)/);
        const medicineName = match ? match[1] : part;
        const quantity = match ? Number(match[2]) : 1;
        return {
          medicineId: `M-${idx}`,
          medicineName,
          unitPrice: 100,
          quantity,
          totalPrice: 100 * quantity,
        };
      });
    })();

    const initialSubtotal = initialItems.reduce((sum, item) => sum + (item.totalPrice || item.unitPrice * item.quantity), 0);

    setViewingInvoice({
      id: invoice.id,
      dbId: invoice.dbId,
      invoiceNumber: invoice.invoiceNumber || invoice.id,
      patientId: invoice.patientId,
      prescriptionId: invoice.prescriptionId,
      patientName: invoice.patientName,
      date: invoice.date,
      medicines: invoice.medicines,
      subtotal: invoice.subtotal || initialSubtotal,
      discountPercent: invoice.discountPercent || 0,
      discount: invoice.discount || 0,
      taxPercent: invoice.taxPercent || 0,
      taxAmount: invoice.taxAmount || invoice.gstAmount || 0,
      totalAmount: invoice.totalAmount,
      paidAmount: invoice.paidAmount || invoice.totalAmount,
      paymentMethod: invoice.paymentMethod || 'Cash',
      paymentStatus: invoice.paymentStatus || 'Paid',
      items: initialItems,
    });

    const dbId = resolveInvoiceDbId(invoice);
    const queryId = dbId || invoice.id;
    try {
      const apiRes = await getInvoiceByIdApi(queryId);
      if (apiRes?.success && apiRes?.data) {
        const item = apiRes.data;
        const patient = patients.find((p: any) => String(p.id) === String(item.patient_id));
        const itemsList = (item.items || []).map((it: any) => {
          const med = medicines.find(
            (m: any) => String(m.id) === String(it.medicine_id) ||
                        String(m.id).replace(/\D/g, '') === String(it.medicine_id)
          );
          const qty = Number(it.quantity ?? 1);
          const uPrice = Number(it.unit_price ?? it.unitPrice ?? med?.price ?? 0);
          const lTotal = Number(it.line_total ?? it.lineTotal ?? (uPrice * qty));
          return {
            medicineId: String(it.medicine_id || it.medicineId || ''),
            medicineName: med?.name || it.medicine_name || it.medicineName || `Medicine #${it.medicine_id}`,
            unitPrice: uPrice,
            quantity: qty,
            totalPrice: lTotal,
            lineTotal: lTotal,
          };
        });

        const rawMode = String(item.payment_mode || item.payment_method || 'Cash').toLowerCase();
        let paymentMethod: 'Cash' | 'Card' | 'UPI' = 'Cash';
        if (rawMode.includes('card')) paymentMethod = 'Card';
        else if (rawMode.includes('upi')) paymentMethod = 'UPI';

        const computedSubtotal = itemsList.reduce((sum: number, it: any) => sum + (it.unitPrice * it.quantity), 0);
        const rawSubtotal = Number(item.subtotal ?? item.subTotal ?? 0);
        const subtotal = rawSubtotal > 0 ? rawSubtotal : (computedSubtotal > 0 ? computedSubtotal : 0);

        const discountPercent = Number(item.discount_percentage ?? item.discountPercent ?? 0);
        const rawDiscount = Number(item.discount_amount ?? item.discountAmount ?? item.discount ?? 0);
        const discount = rawDiscount > 0 ? rawDiscount : (subtotal * discountPercent) / 100;

        const taxPercent = Number(item.tax_percentage ?? item.tax_percent ?? item.taxPercent ?? 0);
        const rawTaxAmount = Number(item.tax_amount ?? item.taxAmount ?? item.gst_amount ?? 0);
        const taxAmount = rawTaxAmount > 0 ? rawTaxAmount : (subtotal * taxPercent) / 100;

        const rawTotal = Number(item.total_amount ?? item.totalAmount ?? 0);
        const totalAmount = rawTotal > 0 ? rawTotal : Math.max(0, subtotal + taxAmount - discount);
        const paidAmount = Number(item.paid_amount ?? item.paidAmount ?? totalAmount);

        setViewingInvoice((prev: any) => ({
          ...prev,
          dbId: item.id,
          invoiceNumber: item.invoice_number || prev.invoiceNumber,
          patientId: item.patient_id || prev.patientId,
          prescriptionId: item.prescription_id ? String(item.prescription_id) : prev.prescriptionId,
          patientName: patient?.name || item.patient_name || prev.patientName || `Patient #${item.patient_id}`,
          date: item.created_at ? String(item.created_at).split('T')[0] : prev.date,
          subtotal: subtotal || prev.subtotal || 0,
          totalAmount: totalAmount || prev.totalAmount || 0,
          paidAmount: paidAmount || totalAmount || prev.paidAmount || 0,
          discount: discount || prev.discount || 0,
          discountPercent: discountPercent || prev.discountPercent || 0,
          taxPercent: taxPercent || prev.taxPercent || 0,
          taxAmount: taxAmount || prev.taxAmount || 0,
          paymentStatus: (item.payment_status === 'Paid' || String(item.status).toLowerCase() === 'paid') ? 'Paid' : 'Pending',
          paymentMethod,
          items: itemsList.length > 0 ? itemsList : prev.items,
        }));
      }
    } catch (err) {
      console.warn("Failed to fetch detailed invoice via API GET /api/v1/pharmacy/invoices/{id}:", err);
    }
    setLoadingDetails(false);
  };

  useEffect(() => {
    if (invoices.length > 0 && !downloadInvoiceId) {
      setDownloadInvoiceId(invoices[0].id);
    }
  }, [invoices, downloadInvoiceId]);

  const handleDownloadInvoice = async (invoice: Invoice) => {
    setDownloadingId(invoice.id);
    toast.success(`Preparing invoice for #${invoice.id}...`);

    let targetInvoice = { ...invoice };
    const matched = invoices.find((inv) => inv.id === invoice.id || String(inv.dbId) === String(invoice.dbId));
    if (matched) {
      targetInvoice = { ...matched, ...invoice };
    }

    const dbId = resolveInvoiceDbId(targetInvoice);

    // 1. Try fetching backend generated PDF if valid integer database ID exists
    if (dbId && !isNaN(Number(dbId)) && Number(dbId) < 1000000000000) {
      try {
        const fileBlob: any = await downloadPharmacyInvoiceApi(dbId);
        const rawBlob = fileBlob?.data ?? fileBlob;
        if (rawBlob && rawBlob instanceof Blob && rawBlob.size > 100 && rawBlob.type.includes('pdf')) {
          const url = window.URL.createObjectURL(rawBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `Pharmacy_Invoice_${targetInvoice.id || dbId}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          toast.success(`Invoice downloaded successfully for #${targetInvoice.id}`);
          setDownloadingId(null);
          return;
        }
      } catch {
        // Silently continue to client-side document generation
      }
    }

    // 2. Fetch latest live invoice details from database if needed
    if (dbId && !isNaN(Number(dbId)) && Number(dbId) < 1000000000000) {
      try {
        const apiRes = await getInvoiceByIdApi(String(dbId));
        if (apiRes?.success && apiRes?.data) {
          const item = apiRes.data;
          const patient = patients.find((p) => String(p.id) === String(item.patient_id));
          targetInvoice = {
            ...targetInvoice,
            id: targetInvoice.id || `PHR-${item.id}`,
            dbId: item.id,
            patientName: patient?.name || item.patient_name || targetInvoice.patientName || `Patient #${item.patient_id}`,
            date: item.created_at ? String(item.created_at).split('T')[0] : targetInvoice.date,
            totalAmount: Number(item.total_amount ?? item.totalAmount ?? targetInvoice.totalAmount),
            paymentStatus: item.payment_status === 'Paid' || item.status === 'paid' ? 'Paid' : 'Pending',
            paymentMethod: (item.payment_method || item.payment_mode || targetInvoice.paymentMethod || 'Cash') as 'Cash' | 'Card' | 'UPI',
          };
        }
      } catch {
        // Continue with available targetInvoice
      }
    }

    try {
      const itemsList = targetInvoice.items && targetInvoice.items.length > 0 ? targetInvoice.items : (() => {
        const parts = (targetInvoice.medicines || '').split(',').map((m) => m.trim()).filter(Boolean);
        if (parts.length === 0) {
          return [{ medicineId: 'M-1', medicineName: 'Pharmacy Dispensed Medication', unitPrice: targetInvoice.totalAmount || 100, quantity: 1 }];
        }
        return parts.map((part, idx) => {
          const match = part.match(/(.+?)\s*\((\d+)\)/);
          const medicineName = match ? match[1] : part;
          const quantity = match ? Number(match[2]) : 1;
          const uPrice = parts.length === 1 && targetInvoice.totalAmount ? targetInvoice.totalAmount : 100;
          return {
            medicineId: `M-${idx + 1}`,
            medicineName,
            unitPrice: uPrice,
            quantity,
          };
        });
      })();

      const subtotalVal = itemsList.reduce((sum, item) => sum + (item.unitPrice || 0) * (item.quantity || 1), 0);
      const discountVal = targetInvoice.discount ?? 0;
      const taxPercentVal = targetInvoice.taxPercent ?? 0;
      const taxVal = targetInvoice.taxAmount ?? (subtotalVal * taxPercentVal) / 100;
      const finalAmountVal = targetInvoice.totalAmount || Math.max(0, subtotalVal + taxVal - discountVal);
      const paidVal = targetInvoice.paidAmount ?? (targetInvoice.paymentStatus === 'Paid' ? finalAmountVal : 0);
      const balanceVal = Math.max(0, Math.round((finalAmountVal - paidVal) * 100) / 100);
      const invoiceDateStr = targetInvoice.date || new Date().toLocaleDateString('en-IN');
      const invoiceNo = targetInvoice.invoiceNumber || targetInvoice.id;
      const cleanPatientName = (targetInvoice.patientName || 'Patient').replace(/\s*\(?#\d+\)?/g, '').trim();

      const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Pharmacy_Invoice_${invoiceNo}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; background-color: #fff; line-height: 1.5; }
    .invoice-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #059669; padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-size: 24px; font-weight: 800; color: #065f46; letter-spacing: -0.5px; }
    .sub-brand { font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-top: 2px; }
    .inv-title { font-size: 20px; font-weight: 700; color: #0f172a; text-align: right; }
    .inv-no { font-size: 13px; font-family: monospace; color: #059669; font-weight: 600; text-align: right; margin-top: 4px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #f1f5f9; }
    .info-group { font-size: 13px; line-height: 1.6; }
    .info-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 2px; }
    .info-val { font-weight: 600; color: #0f172a; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
    .table th { background: #f1f5f9; text-align: left; padding: 10px 14px; font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; border-bottom: 1px solid #cbd5e1; }
    .table td { padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #334155; }
    .table tr.total-row td { font-weight: 700; font-size: 14px; color: #0f172a; background: #f8fafc; border-top: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; }
    .summary-box { display: flex; justify-content: flex-end; margin-bottom: 28px; }
    .summary-table { width: 280px; font-size: 13px; }
    .summary-table td { padding: 6px 10px; }
    .summary-table .final-total { font-weight: 800; font-size: 16px; color: #065f46; border-top: 2px solid #cbd5e1; padding-top: 8px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .badge-paid { background: #dcfce7; color: #166534; }
    .badge-pending { background: #fef9c3; color: #854d0e; }
    .footer { text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 12px; color: #94a3b8; }
    @media print {
      body { padding: 0; }
      .invoice-card { border: none; box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="header">
      <div>
        <div class="brand">NexaCare 360 Pharmacy</div>
        <div class="sub-brand">Hospital Pharmacy & Dispensary</div>
      </div>
      <div>
        <div class="inv-title">PHARMACY INVOICE</div>
        <div class="inv-no">#${invoiceNo}</div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-group">
        <div class="info-label">Patient Details</div>
        <div class="info-val">${cleanPatientName}</div>
        <div>Patient ID: ${targetInvoice.patientId || 'N/A'}</div>
      </div>
      <div class="info-group">
        <div class="info-label">Invoice Details</div>
        <div>Date: ${invoiceDateStr}</div>
        <div>Payment Method: ${targetInvoice.paymentMethod || 'Cash'}</div>
        <div style="margin-top: 4px;">
          <span class="badge ${targetInvoice.paymentStatus === 'Paid' ? 'badge-paid' : 'badge-pending'}">${targetInvoice.paymentStatus}</span>
        </div>
      </div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>#</th>
          <th>Medicine Item</th>
          <th style="text-align: center;">Qty</th>
          <th style="text-align: right;">Unit Price (Rs.)</th>
          <th style="text-align: right;">Total (Rs.)</th>
        </tr>
      </thead>
      <tbody>
        ${itemsList.map((item, i) => `
          <tr>
            <td>${i + 1}</td>
            <td style="font-weight: 600;">${item.medicineName}</td>
            <td style="text-align: center;">${item.quantity}</td>
            <td style="text-align: right; font-family: monospace;">Rs. ${Number(item.unitPrice).toFixed(2)}</td>
            <td style="text-align: right; font-family: monospace; font-weight: 600;">Rs. ${(item.unitPrice * item.quantity).toFixed(2)}</td>
          </tr>
        `).join('')}
        <tr class="total-row">
          <td colspan="4">Subtotal</td>
          <td style="text-align: right; font-family: monospace; font-weight: 700;">Rs. ${subtotalVal.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary-box">
      <table class="summary-table">
        <tr>
          <td>Subtotal:</td>
          <td style="text-align: right; font-family: monospace;">Rs. ${subtotalVal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>GST (${taxPercentVal}%):</td>
          <td style="text-align: right; font-family: monospace;">+Rs. ${taxVal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Discount:</td>
          <td style="text-align: right; font-family: monospace;">-Rs. ${discountVal.toFixed(2)}</td>
        </tr>
        <tr class="final-total">
          <td>Grand Total:</td>
          <td style="text-align: right; font-family: monospace;">Rs. ${finalAmountVal.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Paid Amount:</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600; color: #166534;">Rs. ${paidVal.toFixed(2)}</td>
        </tr>
        ${balanceVal > 0 ? `
        <tr>
          <td>Balance Due:</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600; color: #991b1b;">Rs. ${balanceVal.toFixed(2)}</td>
        </tr>` : ''}
      </table>
    </div>

    <div class="footer">
      <p>Thank you for choosing NexaCare 360 AI Pharmacy!</p>
      <p style="font-size: 10px; margin-top: 4px;">This is an official computer generated invoice and does not require a physical signature.</p>
    </div>
  </div>
</body>
</html>`;

      // 1. Direct PDF document download
      const htmlBlob = new Blob([htmlContent], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(htmlBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `Pharmacy_Invoice_${invoiceNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      // 2. Open print window for immediate browser print-to-PDF
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.write(htmlContent);
        printWin.document.close();
        setTimeout(() => {
          try {
            printWin.print();
          } catch {
            // print dialog error fallback
          }
        }, 300);
      }

      toast.success(`Invoice downloaded successfully for #${invoiceNo}`);
    } catch (err) {
      console.error('Invoice generation failed:', err);
      showApiError(err, 'Failed to download invoice');
    } finally {
      setDownloadingId(null);
    }
  };

  const prefilled = location.state?.prefilledInvoice;
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState(prefilled?.prescriptionId ?? '');
  const [patientName, setPatientName] = useState(prefilled?.patientName ?? '');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'UPI' | 'Net Banking' | 'Online'>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<InvoiceStatus>(INVOICE_PAYMENT_STATUS_OPTIONS[0]);
  const [items, setItems] = useState<InvoiceItem[]>(() => {
    if (prefilled?.items && prefilled.items.length > 0) {
      return prefilled.items;
    }
    return [];
  });
  const [taxPercent, setTaxPercent] = useState<number | ''>(0);
  const [discountPercent, setDiscountPercent] = useState<number | ''>(0);
  const [discountAmount, setDiscountAmount] = useState<number | ''>(0);
  const [dispenseNotes, setDispenseNotes] = useState('');
  const [isFetchingDispense, setIsFetchingDispense] = useState(false);
  const [showDispenseQueue, setShowDispenseQueue] = useState(false);
  const [showRequestBodyInspector, setShowRequestBodyInspector] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const taxWarning =
    taxPercent !== '' && (Number(taxPercent) < 0 || Number(taxPercent) > 100)
      ? Number(taxPercent) < 0
        ? 'Tax percentage cannot be negative.'
        : 'Tax percentage cannot be greater than 100%.'
      : null;
  const discountWarning =
    discountPercent !== '' && (Number(discountPercent) < 0 || Number(discountPercent) > 100)
      ? Number(discountPercent) < 0
        ? 'Discount percentage cannot be negative.'
        : 'Discount percentage cannot be greater than 100%.'
      : null;
  const [showPreview, setShowPreview] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Dispense API Response Body UI State
  const [lastDispenseResponse, setLastDispenseResponse] = useState<DispenseResponseBodyUI | null>(null);
  const [showDispenseResponseModal, setShowDispenseResponseModal] = useState(false);
  const [showRawJsonPayload, setShowRawJsonPayload] = useState(false);

  useEffect(() => {
    if (validationError) {
      const timer = setTimeout(() => {
        setValidationError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [validationError]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1), 0),
    [items]
  );

  const calculatedTaxAmount = useMemo(() => {
    return subtotal > 0 && taxPercent !== '' ? (subtotal * Number(taxPercent)) / 100 : 0;
  }, [subtotal, taxPercent]);

  const calculatedDiscountAmount = useMemo(() => {
    if (discountAmount !== '' && Number(discountAmount) > 0) {
      return Number(discountAmount);
    }
    if (discountPercent !== '' && Number(discountPercent) > 0 && subtotal > 0) {
      return (subtotal * Number(discountPercent)) / 100;
    }
    return 0;
  }, [discountAmount, discountPercent, subtotal]);

  const total = useMemo(() => {
    return Math.max(0, subtotal + calculatedTaxAmount - calculatedDiscountAmount);
  }, [subtotal, calculatedTaxAmount, calculatedDiscountAmount]);

  const handleDiscountPercentChange = (val: string) => {
    if (val === '') {
      setDiscountPercent('');
      setDiscountAmount(0);
    } else {
      const num = Math.min(100, Math.max(0, Number(val)));
      setDiscountPercent(num);
      const calculatedAmt = subtotal > 0 ? (subtotal * num) / 100 : 0;
      setDiscountAmount(Number(calculatedAmt.toFixed(2)));
    }
  };

  const handleDiscountAmountChange = (val: string) => {
    if (val === '') {
      setDiscountAmount('');
      setDiscountPercent(0);
    } else {
      const num = Math.max(0, Number(val));
      setDiscountAmount(num);
      const calculatedPct = subtotal > 0 ? Math.min(100, (num / subtotal) * 100) : 0;
      setDiscountPercent(Number(calculatedPct.toFixed(2)));
    }
  };

  // Pending prescriptions from Swagger GET /api/v1/pharmacy/prescriptions
  const pendingDispensePrescriptions = useMemo(() => {
    return prescriptions.filter((p) => {
      const s = String(p.status || '').toLowerCase();
      return !s.includes('dispensed') && !s.includes('complete');
    });
  }, [prescriptions]);

  // Fetch live prescriptions from Swagger API
  const handleFetchDispenseApi = async () => {
    setIsFetchingDispense(true);
    try {
      if (loadAllData) {
        await loadAllData();
      }
      toast.success('Successfully fetched latest prescriptions & dispense queue from Swagger API!');
      setShowDispenseQueue(true);
    } catch (err) {
      showApiError(err, 'Failed to fetch prescriptions from Swagger API');
    } finally {
      setIsFetchingDispense(false);
    }
  };

  // Select prescription and populate items matching Swagger schema
  const handleSelectPrescription = (presId: string) => {
    setSelectedPrescriptionId(presId);
    setTaxPercent(0);
    setDiscountPercent(0);
    setDiscountAmount(0);
    setValidationError(null);

    if (!presId) {
      setPatientName('');
      setItems([]);
      setDispenseNotes('');
      return;
    }

    const pres = prescriptions.find((p) => String(p.id) === String(presId));
    if (!pres) return;

    // Prefill patient name
    const patientObj = patients.find(
      (p: any) => (p.name || `${p.first_name || ''} ${p.last_name || ''}`).toLowerCase() === pres.patientName.toLowerCase()
    );
    const prefilledPatientName = patientObj
      ? `${patientObj.name || `${patientObj.first_name} ${patientObj.last_name}`} (#${patientObj.id})`
      : pres.patientName;
    setPatientName(prefilledPatientName);

    // Prefill notes from prescription instructions for Swagger notes field
    const presNotes = pres.notes || (pres as any).instructions || `Dispensed prescription #${pres.id} for ${pres.patientName}`;
    setDispenseNotes(presNotes);

    // Fetch & extract medicines from prescription
    const rawMeds = (pres as any).medicines || (pres as any).items || (pres as any).medication || [];
    const prescribedList: Array<{ name: string; quantity: number }> = [];

    if (Array.isArray(rawMeds)) {
      rawMeds.forEach((m: any) => {
        if (typeof m === 'string') {
          const qtyMatch = m.match(/\(Qty:\s*(\d+)\)/i) || m.match(/(\d+)\s*units?/i);
          const name = m.replace(/\(Qty:\s*\d+\)/i, '').replace(/\(\d+\)/, '').trim();
          prescribedList.push({ name: name || m, quantity: qtyMatch ? Number(qtyMatch[1]) : 1 });
        } else if (typeof m === 'object' && m !== null) {
          const name = m.name || m.medicine_name || m.medicineName || m.medicine || `Medicine #${m.medicine_id || m.id || ''}`;
          const quantity = Number(m.quantity || m.qty || 1);
          prescribedList.push({ name, quantity });
        }
      });
    } else if (typeof rawMeds === 'string') {
      rawMeds.split(',').forEach((part) => {
        const trimmed = part.trim();
        if (trimmed) {
          const qtyMatch = trimmed.match(/\((\d+)\)/);
          const name = trimmed.replace(/\(\d+\)/, '').trim();
          prescribedList.push({ name: name || trimmed, quantity: qtyMatch ? Number(qtyMatch[1]) : 1 });
        }
      });
    }

    const newInvoiceItems: InvoiceItem[] = [];
    const unavailableList: string[] = [];

    prescribedList.forEach((pItem) => {
      const pNameLower = pItem.name.toLowerCase();
      const matchedMed = medicines.find((m) => {
        const mNameLower = m.name.toLowerCase();
        return mNameLower === pNameLower || mNameLower.includes(pNameLower) || pNameLower.includes(mNameLower);
      });

      if (!matchedMed) {
        unavailableList.push(`'${pItem.name}' (not in system)`);
        newInvoiceItems.push({
          medicineId: '',
          medicineName: pItem.name,
          unitPrice: 0,
          quantity: pItem.quantity || 1,
          isNotAvailable: true,
          availabilityError: `Medicine '${pItem.name}' is not in system or not available`,
        } as any);
      } else if (Number(matchedMed.quantity || 0) <= 0) {
        unavailableList.push(`'${matchedMed.name}' (out of stock)`);
        newInvoiceItems.push({
          medicineId: '',
          medicineName: matchedMed.name,
          unitPrice: matchedMed.price || 0,
          quantity: pItem.quantity || 1,
          isNotAvailable: true,
          availabilityError: `Medicine '${matchedMed.name}' is out of stock (Available: 0)`,
        } as any);
      } else {
        newInvoiceItems.push({
          medicineId: matchedMed.id,
          medicineName: matchedMed.name,
          unitPrice: matchedMed.price || 0,
          quantity: Math.min(pItem.quantity || 1, matchedMed.quantity),
        });
      }
    });

    if (newInvoiceItems.length > 0) {
      setItems(newInvoiceItems);
    }

    if (unavailableList.length > 0) {
      const errorAlertMsg = `Prescription Warning: The following medicine(s) are not available: ${unavailableList.join(', ')}. Item field highlighted below. Please select available medicines or remove unavailable items.`;
      setValidationError(errorAlertMsg);
      toast.error(errorAlertMsg);
    } else {
      toast.success(`Prescription ${pres.id} loaded successfully for dispensation!`);
    }
  };

  // Live Swagger PrescriptionDispenseRequest body preview
  const swaggerDispensePayload = useMemo(() => {
    return {
      payment_mode: paymentMethod,
      payment_status: String(paymentStatus).toLowerCase(),
      discount_amount: Number(calculatedDiscountAmount || 0),
      discount_percentage: Number(discountPercent || 0),
      tax_percentage: Number(taxPercent || 0),
      notes: dispenseNotes || `Dispensed prescription #${selectedPrescriptionId || 'RX-001'} for ${patientName || 'Patient'}`,
    };
  }, [paymentMethod, paymentStatus, calculatedDiscountAmount, discountPercent, taxPercent, dispenseNotes, selectedPrescriptionId, patientName]);

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(JSON.stringify(swaggerDispensePayload, null, 2));
    setCopiedPayload(true);
    toast.success('Swagger request body JSON copied to clipboard!');
    setTimeout(() => setCopiedPayload(false), 2500);
  };


  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PageHeader
        title="Billing & Pharmacy Dispense"
        subtitle="Generate medicine invoices & dispense prescriptions synchronized with Swagger API"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFetchDispenseApi}
              disabled={isFetchingDispense}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
              title="Fetch live prescriptions & dispense queue from Swagger API (GET /api/v1/pharmacy/prescriptions)"
            >
              <RefreshCw size={13} className={isFetchingDispense ? 'animate-spin' : ''} />
              {isFetchingDispense ? 'Fetching API...' : 'Fetch Dispense API'}
            </button>
            <button
              type="button"
              onClick={() => setShowDispenseQueue(!showDispenseQueue)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all shadow-xs cursor-pointer ${
                showDispenseQueue
                  ? 'bg-purple-600 text-white border-purple-600 shadow-purple-500/20'
                  : 'bg-white border-purple-200 text-purple-700 hover:bg-purple-50'
              }`}
            >
              <Pill size={14} />
              Dispense Queue
              {pendingDispensePrescriptions.length > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${showDispenseQueue ? 'bg-white text-purple-700' : 'bg-purple-100 text-purple-800'}`}>
                  {pendingDispensePrescriptions.length}
                </span>
              )}
            </button>
            <RefreshButton onRefresh={() => loadAllData()} />
            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/20 cursor-pointer"
            >
              <Download size={14} />
              Download Pharmacy Invoice
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Invoices" value={invoices.length} hint="Generated billing records" icon={Receipt} color="indigo" className="h-full" />
        <StatCard title="Total Revenue" value={`Rs. ${invoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint="Total collected & pending" icon={IndianRupee} color="emerald" className="h-full" />
        <StatCard title="Paid Invoices" value={invoices.filter(i => i.paymentStatus === 'Paid').length} hint="Settled bills" icon={CheckCircle2} color="teal" className="h-full" />
        <StatCard title="Pending Payment" value={invoices.filter(i => i.paymentStatus === 'Pending').length} hint="Awaiting settlement" icon={Clock} color="amber" className="h-full" />
        <div
          onClick={() => setShowDispenseQueue(!showDispenseQueue)}
          className="rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50/70 to-indigo-50/40 p-4 shadow-sm hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-800 uppercase tracking-wider">Awaiting Dispense</span>
            <div className="p-2 rounded-xl bg-purple-100 text-purple-700">
              <Pill size={16} />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-purple-950 font-mono">{pendingDispensePrescriptions.length}</div>
            <p className="text-[11px] text-purple-600 font-medium mt-0.5 flex items-center gap-1">
              <span>{showDispenseQueue ? 'Click to hide queue' : 'Click to inspect queue'}</span>
              <ChevronDown size={12} className={`transition-transform ${showDispenseQueue ? 'rotate-180' : ''}`} />
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Pending Prescriptions Dispense Queue Strip */}
      {showDispenseQueue && (
        <div className="rounded-2xl border border-purple-200 bg-white p-5 space-y-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-purple-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-100 text-purple-700">
                <Pill size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-purple-950 flex items-center gap-2">
                  Prescription Dispense Queue
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
                    {pendingDispensePrescriptions.length} Pending
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded-md">
                    GET /api/v1/pharmacy/prescriptions
                  </span>
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Select a prescription to load its prescribed medicines and prepare the dispense request body according to Swagger API
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDispenseQueue(false)}
              className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-400 hover:text-neutral-600 transition-all cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {pendingDispensePrescriptions.length === 0 ? (
            <div className="text-center py-6 text-neutral-500 text-xs italic bg-purple-50/50 rounded-xl border border-purple-100">
              No pending prescriptions awaiting dispensation. All prescriptions have been dispensed!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {pendingDispensePrescriptions.map((p) => {
                const isSelected = String(p.id) === String(selectedPrescriptionId);
                const medCount = Array.isArray((p as any).medicines) ? (p as any).medicines.length : (p.medicines ? 1 : 0);
                return (
                  <div
                    key={p.id}
                    className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/60 shadow-sm ring-1 ring-indigo-500'
                        : 'border-neutral-200 hover:border-purple-300 bg-white hover:bg-purple-50/20'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold font-mono text-purple-900 bg-purple-100/80 px-2 py-0.5 rounded-md">
                          #{p.id}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          {p.status || 'Pending'}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-neutral-900">{p.patientName}</div>
                      <div className="text-[11px] text-neutral-500 flex items-center justify-between">
                        <span>Dr. {p.doctorName || 'Assigned Doctor'}</span>
                        <span className="font-mono text-[10px]">{p.date || 'Today'}</span>
                      </div>
                      <div className="text-[11px] text-neutral-600 line-clamp-1 bg-neutral-50 px-2 py-1 rounded border border-neutral-100 font-mono">
                        {p.medicines || `${medCount} medicine(s) prescribed`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectPrescription(String(p.id));
                        setShowDispenseQueue(false);
                      }}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-600 hover:text-white border border-purple-200'
                      }`}
                    >
                      <Pill size={13} />
                      {isSelected ? 'Currently Selected' : 'Dispense This Prescription'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-5 shadow-sm">
        {/* Form Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Receipt size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-neutral-900 tracking-wide">
                  {selectedPrescriptionId ? 'Prescription Dispense & Pharmacy Billing' : 'Create Pharmacy Invoice'}
                </h3>
                {selectedPrescriptionId && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200 font-mono">
                    Rx #{selectedPrescriptionId}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-500">
                Select prescription or patient, add medicines, and generate bill.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRequestBodyInspector(!showRequestBodyInspector)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                showRequestBodyInspector
                  ? 'bg-neutral-900 text-neutral-100 border-neutral-900'
                  : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
              title="Toggle live Swagger JSON request body preview"
            >
              <Code size={13} />
              {showRequestBodyInspector ? 'Hide Request Body' : 'Inspect Request Body'}
            </button>
          </div>
        </div>

        {validationError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-2.5 shadow-sm animate-in fade-in duration-200">
            <div className="flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0 text-rose-500" />
              <span className="font-bold text-rose-900">{validationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="p-1 hover:bg-rose-100 rounded-lg text-rose-500 transition-all shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* SECTION 1: Prescription & Patient Source */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-neutral-200 text-neutral-700 text-[10px] flex items-center justify-center font-bold">1</span>
              Prescription & Patient Details
            </span>
            {selectedPrescriptionId && (
              <button
                type="button"
                onClick={() => handleSelectPrescription('')}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Clear Prescription Selection
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 bg-neutral-50/80 p-4 rounded-xl border border-neutral-200/60">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 flex items-center justify-between">
                <span>Prescription (Optional)</span>
                {pendingDispensePrescriptions.length > 0 && (
                  <span className="text-[9px] text-purple-700 font-bold font-mono">
                    {pendingDispensePrescriptions.length} Pending
                  </span>
                )}
              </label>
              <select
                value={selectedPrescriptionId}
                onChange={(e) => handleSelectPrescription(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 transition-all shadow-xs"
              >
                <option value="">-- Direct Sale (No Prescription) --</option>
                {prescriptions.map((pres) => {
                  const s = String(pres.status || '').toLowerCase();
                  const isPending = !s.includes('dispensed') && !s.includes('complete');
                  return (
                    <option key={pres.id} value={pres.id}>
                      {isPending ? '⏳ [Pending] ' : '✓ '}Prescription #{pres.id} - {pres.patientName} ({pres.medicines || 'Medicines'})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Patient Name</label>
              <select
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                disabled={!!selectedPrescriptionId}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 disabled:opacity-60 disabled:bg-neutral-100 disabled:cursor-not-allowed transition-all shadow-xs"
              >
                <option value="">Select Patient</option>
                {patients.map((p: any) => {
                  const fullName = p.name || `${p.first_name} ${p.last_name}`;
                  const value = `${fullName} (#${p.id})`;
                  return (
                    <option key={p.id} value={value}>
                      {fullName}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Dispense Type</label>
              <div className="px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-neutral-700 flex items-center justify-between shadow-xs">
                <span>{selectedPrescriptionId ? 'Prescription Dispense' : 'Direct Over-the-Counter'}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${selectedPrescriptionId ? 'bg-purple-100 text-purple-800' : 'bg-neutral-100 text-neutral-700'}`}>
                  {selectedPrescriptionId ? 'Swagger POST' : 'Direct'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">Prescribing Doctor</label>
              <div className="px-3 py-2.5 rounded-xl border border-neutral-200 bg-neutral-100/70 text-xs font-medium text-neutral-600 truncate shadow-xs">
                {selectedPrescriptionId
                  ? prescriptions.find((p) => String(p.id) === String(selectedPrescriptionId))?.doctorName || 'Prescribed by Physician'
                  : 'N/A (Direct Billing)'}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Medicine Items List */}
        <div className="space-y-3 bg-neutral-50/80 p-4 rounded-xl border border-neutral-200/60">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">Medicine Items</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <button
              type="button"
              disabled={medicines.length === 0}
              onClick={() => {
                if (medicines.length > 0) {
                  setItems((prev) => [
                    ...prev,
                    {
                      medicineId: medicines[0].id,
                      medicineName: medicines[0].name,
                      unitPrice: medicines[0].price,
                      quantity: 1,
                    },
                  ]);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-3 py-1.5 transition-all shadow-xs cursor-pointer disabled:opacity-40"
            >
              <Plus size={14} />
              Add Medicine
            </button>
          </div>

          {items.length > 0 && (
            <div className="hidden sm:grid grid-cols-12 gap-3 px-3 py-1 text-[10px] font-bold uppercase text-neutral-500 tracking-wider">
              <div className="col-span-5">Medicine</div>
              <div className="col-span-3 text-right">Unit Price</div>
              <div className="col-span-2 text-center">Quantity</div>
              <div className="col-span-1 text-right">Total</div>
              <div className="col-span-1 text-right">Remove</div>
            </div>
          )}

          <div className="space-y-2">
            {items.map((item, index) => {
              const currentMed = medicines.find((m) => m.id === item.medicineId);
              const expiryInfo = getMedicineExpiryDetails(currentMed);
              const isExpired = expiryInfo.isExpired;
              const isExpiringSoon = expiryInfo.isExpiringSoon && !isExpired;

              const isMissingOrOutOfStock = !item.medicineId || (item as any).isNotAvailable || (currentMed && currentMed.quantity <= 0);
              const isNotFoundInSystem = !currentMed && !item.medicineId;
              const errorMsg = (item as any).availabilityError || (isNotFoundInSystem ? `Medicine '${item.medicineName}' is not in system or not available` : (currentMed && currentMed.quantity <= 0 ? `Medicine '${currentMed.name}' is out of stock` : null));

              return (
                <div key={`${item.medicineId || item.medicineName}-${index}`} className="space-y-2">
                  <div
                    className={`grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3 rounded-xl border transition-all ${
                      isExpired
                        ? 'bg-rose-50/95 border-2 border-rose-500 shadow-sm'
                        : isExpiringSoon
                        ? 'bg-amber-50/90 border-2 border-amber-400 shadow-xs'
                        : isMissingOrOutOfStock
                        ? 'bg-rose-50/90 border-2 border-rose-400 shadow-xs'
                        : 'bg-white border-neutral-200 hover:border-neutral-300 shadow-xs'
                    }`}
                  >
                    <div className="sm:col-span-5">
                      <select
                        value={item.medicineId}
                        onChange={(e) => {
                          const medId = e.target.value;
                          const med = medicines.find((m) => m.id === medId);
                          if (!med) return;
                          setItems((prev) =>
                            prev.map((row, rowIndex) =>
                              rowIndex === index
                                ? {
                                    ...row,
                                    medicineId: med.id,
                                    medicineName: med.name,
                                    unitPrice: med.price,
                                    isNotAvailable: false,
                                    availabilityError: undefined,
                                  }
                                : row
                            )
                          );
                        }}
                        className={`w-full rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none transition-all ${
                          isExpired
                            ? 'bg-white border-2 border-rose-600 text-rose-950 font-extrabold focus:ring-2 focus:ring-rose-500'
                            : isExpiringSoon
                            ? 'bg-white border-2 border-amber-500 text-amber-950 font-bold focus:ring-2 focus:ring-amber-400'
                            : isMissingOrOutOfStock
                            ? 'bg-white border-2 border-rose-500 text-rose-900 shadow-xs focus:ring-2 focus:ring-rose-400'
                            : 'border border-neutral-200 bg-neutral-50/50 text-neutral-800 focus:border-indigo-500'
                        }`}
                      >
                        <option value="" className="text-rose-700 font-bold">
                          {item.medicineName ? `-- Select Medicine (Not Available: ${item.medicineName}) --` : '-- Select Medicine --'}
                        </option>
                        {medicines.map((medicine) => {
                          const mExp = getMedicineExpiryDetails(medicine);
                          let expiryTag = '';
                          if (mExp.isExpired) {
                            expiryTag = ` [⚠️ EXPIRED: Expired on ${mExp.formattedExpiryDate || 'past date'}]`;
                          } else if (mExp.isExpiringSoon) {
                            expiryTag = ` [⚠️ EXPIRES SOON: Exp: ${mExp.formattedExpiryDate || ''}${mExp.daysLeft !== null ? ` in ${mExp.daysLeft}d` : ''}]`;
                          }

                          return (
                            <option
                              key={medicine.id}
                              value={medicine.id}
                              className={mExp.isExpired ? 'text-rose-700 font-bold bg-rose-50' : mExp.isExpiringSoon ? 'text-amber-800 font-bold bg-amber-50' : 'text-neutral-800 font-medium'}
                            >
                              {medicine.name} (Available: {medicine.quantity}){medicine.quantity <= 0 ? ' [OUT OF STOCK]' : ''}{expiryTag}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="sm:col-span-3 flex items-center">
                      <div className="relative w-full">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400">Rs.</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((row, rowIndex) =>
                                rowIndex === index
                                  ? { ...row, unitPrice: Math.max(0, Number(e.target.value)) }
                                  : row
                              )
                            )
                          }
                          className="w-full text-right rounded-xl border border-neutral-200 bg-white pl-7 pr-2.5 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 font-bold"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2 flex items-center justify-center">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, rowIndex) =>
                              rowIndex === index ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row
                            )
                          )
                        }
                        className="w-full text-center rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 font-bold"
                      />
                    </div>

                    <div className="sm:col-span-1 flex items-center justify-between sm:justify-end gap-1.5 px-1">
                      <span className="text-[10px] text-neutral-500 sm:hidden">Total:</span>
                      <span className="text-xs font-extrabold font-mono text-emerald-700">Rs. {(item.unitPrice * item.quantity).toFixed(2)}</span>
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, rowIndex) => rowIndex !== index))}
                        className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer shadow-2xs"
                        title="Remove medicine item"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* EXPIRED RED ERROR BANNER */}
                  {isExpired && (
                    <div className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs text-rose-900 bg-rose-100 border border-rose-300 rounded-xl shadow-2xs font-medium animate-in fade-in duration-150">
                      <AlertOctagon size={16} className="shrink-0 text-rose-600 mt-0.5" />
                      <div>
                        <strong className="font-bold text-rose-950 block">⚠️ MEDICINE EXPIRED — CANNOT BE BILLED / DISPENSED</strong>
                        <span>
                          Medicine <strong>'{item.medicineName || currentMed?.name}'</strong> expired on{' '}
                          <strong className="underline font-bold">{expiryInfo.formattedExpiryDate || 'past expiry date'}</strong>
                          {expiryInfo.daysLeft !== null && ` (${Math.abs(expiryInfo.daysLeft)} days ago)`}. Expired medicines cannot be billed or dispensed. Please select an active unexpired medicine or remove this item.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* EXPIRING SOON AMBER WARNING BANNER */}
                  {isExpiringSoon && (
                    <div className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs text-amber-900 bg-amber-100 border border-amber-300 rounded-xl shadow-2xs font-medium animate-in fade-in duration-150">
                      <AlertTriangle size={16} className="shrink-0 text-amber-700 mt-0.5" />
                      <div>
                        <strong className="font-bold text-amber-950 block">⚠️ MEDICINE EXPIRING SOON WARNING</strong>
                        <span>
                          Medicine <strong>'{item.medicineName || currentMed?.name}'</strong> will expire soon on{' '}
                          <strong className="underline font-bold">{expiryInfo.formattedExpiryDate || 'near date'}</strong>
                          {expiryInfo.daysLeft !== null && ` (in ${expiryInfo.daysLeft} day${expiryInfo.daysLeft === 1 ? '' : 's'})`}. Please check batch details before dispensing.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Missing/Out-of-Stock Error */}
                  {!isExpired && errorMsg && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold text-rose-900 bg-rose-100 border border-rose-300 rounded-xl shadow-xs animate-in fade-in duration-150">
                      <AlertCircle size={16} className="shrink-0 text-rose-600" />
                      <span className="font-bold text-rose-900">{errorMsg}</span>
                    </div>
                  )}
                </div>
              );
            })}

            {items.length === 0 && (
              <div className="text-center py-6 text-xs text-neutral-500 italic bg-white rounded-xl border border-neutral-200">
                No medicine items added yet. Click "+ Add Medicine" above to add items.
              </div>
            )}
          </div>
        </div>

        {/* SECTION 3: Dispense & Payment Terms */}
        <div className="space-y-3 bg-neutral-50/80 p-4 rounded-xl border border-neutral-200/60">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-neutral-200 text-neutral-700 text-[10px] flex items-center justify-center font-bold">3</span>
              Dispense & Payment Terms
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Field 1: payment_mode */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Payment Mode <span className="text-rose-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-semibold text-neutral-800 focus:outline-none focus:border-indigo-500 transition-all shadow-xs"
              >
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="UPI">UPI</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Online">Online</option>
              </select>
            </div>

            {/* Field 2: payment_status */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as InvoiceStatus)}
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-semibold text-neutral-800 focus:outline-none focus:border-indigo-500 transition-all shadow-xs"
              >
                {INVOICE_PAYMENT_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {/* Field 3: discount_percentage & discount_amount (Bi-directionally Synced) */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Discount (% & ₹)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="0%"
                    value={discountPercent}
                    onChange={(e) => handleDiscountPercentChange(e.target.value)}
                    className={`w-full rounded-xl border bg-white pl-2.5 pr-6 py-2.5 text-xs font-bold text-neutral-800 focus:outline-none ${
                      discountWarning ? 'border-rose-500' : 'border-neutral-200 focus:border-indigo-500'
                    }`}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">%</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    placeholder="₹0"
                    value={discountAmount}
                    onChange={(e) => handleDiscountAmountChange(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-white pl-5 pr-2 py-2.5 text-xs font-bold text-neutral-800 focus:outline-none focus:border-indigo-500"
                  />
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">₹</span>
                </div>
              </div>
              {discountWarning && <span className="text-[9px] text-rose-600 font-semibold block">{discountWarning}</span>}
            </div>

            {/* Field 4: tax_percentage */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Tax % (Max 100%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={taxPercent}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      setTaxPercent('');
                    } else {
                      const num = Number(val);
                      setTaxPercent(Math.min(100, Math.max(0, num)));
                    }
                  }}
                  className={`w-full rounded-xl border bg-white px-3 py-2.5 text-xs font-bold text-neutral-800 focus:outline-none ${
                    taxWarning ? 'border-rose-500' : 'border-neutral-200 focus:border-indigo-500'
                  }`}
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-neutral-400 pointer-events-none">%</span>
              </div>
              {taxWarning && <span className="text-[9px] text-rose-600 font-semibold block">{taxWarning}</span>}
            </div>
          </div>
        </div>

        {/* SECTION 4: Pharmacist Dispense Notes */}
        <div className="space-y-2 bg-neutral-50/80 p-4 rounded-xl border border-neutral-200/60">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700 flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-neutral-200 text-neutral-700 text-[10px] flex items-center justify-center font-bold">4</span>
              Pharmacist Dispense Notes
            </span>
            <span className="text-[10px] text-neutral-400 font-medium">(Optional)</span>
          </div>
          <div className="space-y-2">
            <textarea
              rows={2}
              value={dispenseNotes}
              onChange={(e) => setDispenseNotes(e.target.value)}
              placeholder="e.g. Dispensed full course to patient, verified dosage instructions and expiry dates..."
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:border-indigo-500 transition-all shadow-xs"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-neutral-400 font-medium">Quick notes:</span>
              {[
                'Full course dosage explained to patient',
                'Patient advised to take after food',
                'Generic equivalent approved & dispensed',
                'Prescription verified with doctor',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setDispenseNotes(dispenseNotes ? `${dispenseNotes}. ${chip}` : chip)}
                  className="px-2 py-0.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-[10px] text-neutral-600 transition-all cursor-pointer"
                >
                  + {chip}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* SECTION 5: Swagger Request Body Inspector (Live Preview) */}
        {showRequestBodyInspector && (
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 space-y-3 shadow-md animate-in fade-in duration-150">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold border border-emerald-500/30">
                  POST
                </span>
                <span className="text-xs font-mono text-neutral-300">
                  /api/v1/pharmacy/prescriptions/{selectedPrescriptionId || '{prescription_id}'}/dispense
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-bold transition-all cursor-pointer"
              >
                {copiedPayload ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copiedPayload ? 'Copied!' : 'Copy JSON'}
              </button>
            </div>
            <pre className="text-xs font-mono text-emerald-300 bg-neutral-900/90 p-3 rounded-lg overflow-x-auto border border-neutral-800">
              {JSON.stringify(swaggerDispensePayload, null, 2)}
            </pre>
            <p className="text-[10px] text-neutral-400">
              * Matches Swagger schema <span className="text-neutral-200 font-mono">PrescriptionDispenseRequest</span>. This exact payload is transmitted when clicking the button below.
            </p>
          </div>
        )}

        {/* SECTION 6: Calculation Summary Ribbon & Submit Button */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-neutral-50/90 p-4 rounded-xl border border-neutral-200/80 shadow-2xs">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs">
            <div>
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Subtotal</span>
              <span className="text-sm font-bold font-mono text-neutral-900">Rs. {subtotal.toFixed(2)}</span>
            </div>
            <div className="text-neutral-300 font-bold hidden sm:inline">−</div>
            <div>
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Discount</span>
              <span className="text-sm font-bold font-mono text-amber-600">
                Rs. {calculatedDiscountAmount.toFixed(2)}{' '}
                <span className="text-[11px] font-medium text-neutral-400">({discountPercent || 0}%)</span>
              </span>
            </div>
            <div className="text-neutral-300 font-bold hidden sm:inline">+</div>
            <div>
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">Tax</span>
              <span className="text-sm font-bold font-mono text-neutral-800">
                Rs. {((subtotal * Number(taxPercent || 0)) / 100).toFixed(2)}{' '}
                <span className="text-[11px] font-medium text-neutral-400">({taxPercent || 0}%)</span>
              </span>
            </div>
            <div className="h-8 w-px bg-neutral-200 hidden md:block" />
            <div className="bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-xl">
              <span className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider block">Final Amount</span>
              <span className="text-base font-black font-mono text-emerald-700">Rs. {total.toFixed(2)}</span>
            </div>
          </div>

          <div className="w-full lg:w-auto flex justify-end shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!patientName.trim()) {
                  setValidationError('Please select or enter a Patient Name.');
                  return;
                }
                if (items.length === 0) {
                  setValidationError('Please add at least one medicine item.');
                  return;
                }
                const invalidItem = items.find((i) => !i.medicineId || (i as any).isNotAvailable);
                if (invalidItem) {
                  setValidationError(`Cannot generate invoice: Medicine '${invalidItem.medicineName}' is not in system or not available in stock. Please select an available medicine or remove the item.`);
                  return;
                }
                const expiredItem = items.find((i) => {
                  const med = medicines.find((m) => m.id === i.medicineId);
                  return getMedicineExpiryDetails(med).isExpired;
                });
                if (expiredItem) {
                  setValidationError(`Cannot generate invoice: Medicine '${expiredItem.medicineName}' has EXPIRED and cannot be billed. Please select an unexpired medicine or remove the item.`);
                  return;
                }
                if (taxPercent !== '' && (Number(taxPercent) < 0 || Number(taxPercent) > 100)) {
                  setValidationError('Tax percentage must be between 0% and 100%.');
                  return;
                }
                if (discountPercent !== '' && (Number(discountPercent) < 0 || Number(discountPercent) > 100)) {
                  setValidationError('Discount percentage must be between 0% and 100%.');
                  return;
                }
                setValidationError(null);

                (async () => {
                  try {
                    const discountVal = Number(calculatedDiscountAmount || 0);

                    // Payload strictly adhering to Swagger PrescriptionDispenseRequest
                    const dispensePayload = {
                      payment_mode: paymentMethod,
                      payment_status: String(paymentStatus).toLowerCase(),
                      discount_amount: discountVal,
                      discount_percentage: Number(discountPercent || 0),
                      tax_percentage: Number(taxPercent || 0),
                      notes: dispenseNotes || `Dispensed invoice for ${patientName}`,
                    };

                    await addInvoice(
                      {
                        patientName,
                        medicines: items.map((i) => `${i.medicineName} (${i.quantity})`).join(', '),
                        totalAmount: total,
                        paymentMethod,
                        paymentStatus,
                        discount: discountVal,
                        discountPercent: Number(discountPercent || 0),
                        taxPercent: Number(taxPercent || 0),
                      },
                      items.map((i) => ({ medicineId: i.medicineId, quantity: i.quantity, unitPrice: i.unitPrice })),
                      selectedPrescriptionId || undefined
                    );

                    if (selectedPrescriptionId) {
                      const res = await completePrescription(selectedPrescriptionId, dispensePayload);
                      const rawData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
                      const parsedDispense = parseDispenseResponseBody(rawData, {
                        prescriptionId: selectedPrescriptionId,
                        patientName,
                        paymentMethod,
                        paymentStatus,
                        subtotal,
                        discountVal,
                        taxVal: (subtotal * Number(taxPercent || 0)) / 100,
                        total,
                        items,
                      });
                      setLastDispenseResponse(parsedDispense);
                      setShowDispenseResponseModal(true);
                    }

                    if (loadAllData) {
                      await loadAllData();
                    }

                    toast.success(
                      selectedPrescriptionId
                        ? `Prescription #${selectedPrescriptionId} dispensed & billed successfully!`
                        : 'Invoice created successfully!'
                    );
                    setShowPreview(true);
                    setSelectedPrescriptionId('');
                    setPatientName('');
                    setItems([]);
                    setTaxPercent(0);
                    setDiscountPercent(0);
                    setDiscountAmount(0);
                    setDispenseNotes('');
                  } catch (err: any) {
                    console.error('Failed to generate invoice / dispense prescription:', err);
                    setValidationError(getApiErrorMessage(err) || 'Failed to complete transaction. Please check details.');
                  }
                })();
              }}
              className="w-full lg:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md shadow-emerald-950/15 hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {selectedPrescriptionId ? <Pill size={15} /> : <Receipt size={15} />}
              {selectedPrescriptionId ? 'Dispense Prescription & Bill' : 'Generate Invoice'}
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-neutral-200 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <Receipt size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-neutral-900 tracking-wide flex items-center gap-2">
              Pharmacy Invoices List
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold font-mono bg-indigo-100 text-indigo-800 border border-indigo-200">
                {filteredInvoices.length} Invoices {hasActiveFilters ? 'Filtered' : 'Fetched'}
              </span>
            </h3>
            <p className="text-[11px] text-neutral-500">All generated pharmacy billing records fetched directly from backend API</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadAllData()}
          className="px-3 py-1.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <RefreshCw size={13} />
          Refresh List
        </button>
      </div>

      {/* Pharmacy Invoices Filter Bar (Swagger API query parameters: patient_name, status, date) */}
      <div className="bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-600 px-1">
            <Filter size={14} className="text-indigo-600" />
            <span>Filters:</span>
          </div>

          {/* Patient Name Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by patient name..."
              value={filterPatientName}
              onChange={(e) => setFilterPatientName(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs text-neutral-800 placeholder-neutral-400 transition-all font-medium shadow-2xs"
            />
            {filterPatientName && (
              <button
                type="button"
                onClick={() => setFilterPatientName('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                title="Clear patient name filter"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Status Dropdown Filter */}
          <div className="min-w-[140px]">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-medium text-neutral-800 transition-all cursor-pointer shadow-2xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PENDING">Pending</option>
              <option value="CANCELLED">Cancelled / Refunded</option>
            </select>
          </div>

          {/* Date Picker Filter */}
          <div className="relative min-w-[150px]">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-indigo-500 focus:outline-none text-xs font-medium text-neutral-800 transition-all cursor-pointer shadow-2xs"
              title="Filter by invoice date"
            />
          </div>
        </div>

        {/* Reset / Clear Filters */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
          >
            <RotateCcw size={13} />
            Clear Filters
          </button>
        )}
      </div>

      <DataTable
        rows={filteredInvoices}
        pageSize={10}
        columns={[
          {
            key: 'id',
            header: 'Invoice',
            render: (row) => (
              <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 shadow-xs">
                {row.id}
              </span>
            ),
          },
          {
            key: 'patient',
            header: 'Patient',
            render: (row) => {
              const rawName = row.patientName ? String(row.patientName).replace(/\s*\(?#\d+\)?/g, '').trim() : '';
              const displayName = rawName || row.patientName || 'Walk-in Patient';
              return (
                <span className="font-bold text-neutral-900">
                  {displayName}
                </span>
              );
            },
          },
          { key: 'medicines', header: 'Medicines', render: (row) => <span className="font-semibold text-neutral-800 max-w-[220px] truncate block" title={row.medicines}>{row.medicines || 'N/A'}</span> },
          { key: 'amount', header: 'Amount', render: (row) => <span className="font-mono font-bold text-emerald-700">Rs. {row.totalAmount}</span> },
          { key: 'discount', header: 'Discount', render: (row) => <span className="font-mono font-semibold text-neutral-700">{row.discount !== undefined ? `Rs. ${row.discount}` : 'Rs. 0'}</span> },
          {
            key: 'method',
            header: 'Method',
            render: (row) => {
              const method = row.paymentMethod || (row as any).payment_method || 'Cash';
              return (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold text-neutral-800 bg-neutral-100 border border-neutral-200 shadow-2xs font-mono">
                  {method}
                </span>
              );
            },
          },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          { key: 'date', header: 'Date', render: (row) => <span className="font-mono font-semibold text-neutral-700">{row.date}</span> },
          {
            key: 'actions',
            header: 'Actions',
            className: 'text-right',
            render: (row) => (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => handleViewParticularDetails(row)}
                  className="p-1.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-600 hover:bg-sky-100 transition-all flex items-center justify-center cursor-pointer shadow-2xs"
                  title="View Particular Invoice Details"
                >
                  <Eye size={13} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadInvoice(row)}
                  disabled={downloadingId === row.id}
                  className="p-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 disabled:opacity-40 transition-all flex items-center justify-center cursor-pointer shadow-2xs"
                  title="Download Invoice PDF"
                >
                  {downloadingId === row.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleStartEdit(row)}
                  className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100 transition-all flex items-center justify-center cursor-pointer shadow-2xs"
                  title="Edit Invoice"
                >
                  <Edit2 size={13} />
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteInvoice(row)}
                  className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all flex items-center justify-center cursor-pointer shadow-2xs"
                  title="Delete Invoice"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />

      {/* Edit Invoice Modal */}
      {editingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 space-y-4 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-neutral-900">Edit Pharmacy Invoice</h3>
                <p className="text-[11px] text-neutral-500">Update invoice details and medicine itemization</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="text-neutral-400 hover:text-neutral-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Invoice ID</label>
                  <input
                    type="text"
                    disabled
                    value={editingInvoice.id}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-100 px-3 py-2 text-neutral-600 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Patient Name</label>
                  <input
                    type="text"
                    value={editPatientName}
                    onChange={(e) => setEditPatientName(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Payment Status</label>
                  <select
                    value={editPaymentStatus}
                    onChange={(e) => setEditPaymentStatus(e.target.value as any)}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-semibold"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Pending">Pending</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Payment Method</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value as any)}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-semibold"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              {/* Medicine Items Editor in Edit Modal */}
              <div className="space-y-2.5 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200/80">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600">Medicine Items Breakdown</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (medicines.length > 0) {
                        setEditItems((prev) => [
                          ...prev,
                          {
                            medicineId: medicines[0].id,
                            medicineName: medicines[0].name,
                            unitPrice: medicines[0].price,
                            quantity: 1,
                          },
                        ]);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold border border-indigo-200 cursor-pointer"
                  >
                    <Plus size={12} /> Add Item
                  </button>
                </div>

                <div className="space-y-2">
                  {editItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-neutral-200 text-xs">
                      <div className="col-span-5">
                        <select
                          value={item.medicineId}
                          onChange={(e) => {
                            const med = medicines.find((m) => m.id === e.target.value);
                            if (!med) return;
                            setEditItems((prev) =>
                              prev.map((row, rowIndex) =>
                                rowIndex === idx
                                  ? { ...row, medicineId: med.id, medicineName: med.name, unitPrice: med.price }
                                  : row
                              )
                            );
                          }}
                          className="w-full rounded-md border border-neutral-200 px-2 py-1 text-xs text-neutral-800"
                        >
                          {medicines.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-3">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setEditItems((prev) =>
                              prev.map((row, rowIndex) =>
                                rowIndex === idx ? { ...row, unitPrice: Number(e.target.value) } : row
                              )
                            )
                          }
                          placeholder="Price"
                          className="w-full text-right rounded-md border border-neutral-200 px-2 py-1 text-xs font-mono"
                        />
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setEditItems((prev) =>
                              prev.map((row, rowIndex) =>
                                rowIndex === idx ? { ...row, quantity: Math.max(1, Number(e.target.value)) } : row
                              )
                            )
                          }
                          className="w-full text-center rounded-md border border-neutral-200 px-2 py-1 text-xs font-mono"
                        />
                      </div>

                      <div className="col-span-2 text-right">
                        <button
                          type="button"
                          onClick={() => setEditItems((prev) => prev.filter((_, rowIndex) => rowIndex !== idx))}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Discount (Rs., Max Subtotal)</label>
                  <input
                    type="number"
                    min={0}
                    value={editDiscount}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setEditDiscount('');
                      } else {
                        const num = Math.max(0, Number(val));
                        const subtotal = editItems.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1), 0);
                        setEditDiscount(subtotal > 0 ? Math.min(subtotal, num) : Math.min(100, num));
                      }
                    }}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Tax % (Max 100%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editTaxPercent}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        setEditTaxPercent('');
                      } else {
                        const num = Number(val);
                        setEditTaxPercent(Math.min(100, Math.max(0, num)));
                      }
                    }}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 block mb-1">Total Amount (Rs.)</label>
                  <input
                    type="number"
                    min={0}
                    value={editTotalAmount}
                    onChange={(e) => setEditTotalAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-neutral-800 focus:outline-none focus:border-indigo-500 font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!editingInvoice) return;
                  try {
                    const medicinesStr = editItems.map((i) => `${i.medicineName} (${i.quantity})`).join(', ');
                    const calculatedSubtotal = editItems.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1), 0);
                    const taxVal = (calculatedSubtotal * Number(editTaxPercent || 0)) / 100;
                    const discountVal = Number(editDiscount || 0);
                    const finalTotal = editTotalAmount !== '' ? Number(editTotalAmount) : Math.max(0, calculatedSubtotal + taxVal - discountVal);

                    await updateInvoice(
                      editingInvoice.id,
                      {
                        patientName: editPatientName,
                        totalAmount: finalTotal,
                        discount: discountVal,
                        taxPercent: Number(editTaxPercent || 0),
                        paymentStatus: editPaymentStatus as any,
                        paymentMethod: editPaymentMethod as any,
                        medicines: medicinesStr,
                        items: editItems,
                      },
                      editItems
                    );
                    toast.success(`Invoice ${editingInvoice.id} updated successfully`);
                    setEditingInvoice(null);
                  } catch (err) {
                    showApiError(err, 'Failed to update invoice');
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      <InvoiceModal
        open={showPreview}
        patientName={patientName}
        items={items}
        taxPercent={Number(taxPercent)}
        discountPercent={Number(discountPercent)}
        onClose={() => setShowPreview(false)}
        onDownload={() => {
          if (invoices.length > 0) {
            handleDownloadInvoice(invoices[0]);
          } else {
            handleDownloadInvoice({
              id: `INV-TEMP-${Date.now()}`,
              patientName,
              medicines: items.map((it) => `${it.medicineName} (${it.quantity})`).join(', '),
              totalAmount: total,
              paymentMethod,
              paymentStatus,
              date: new Date().toISOString().split('T')[0],
              discount: (subtotal * Number(discountPercent)) / 100,
              taxPercent: Number(taxPercent),
              items,
            });
          }
        }}
      />

      {/* Download Invoice Selection Modal */}
      <Sheet open={showDownloadModal} onOpenChange={(val) => { if (!val) setShowDownloadModal(false); }}>
        <SheetContent className="bg-[#0b0f19] border-white/10">
          <SheetHeader className="border-white/10">
            <SheetTitle className="text-sm font-bold text-white uppercase tracking-wider">Download Pharmacy Invoice</SheetTitle>
            <SheetCloseButton className="text-neutral-300 hover:bg-white/5" />
          </SheetHeader>
          <SheetBody>
            <div className="space-y-4 text-xs text-neutral-300">
              <p className="text-neutral-400">Select a recent invoice or enter a custom invoice number to download.</p>
              
              <div className="space-y-2">
                <label className="text-neutral-400 block font-bold">Recent Invoices</label>
                <select
                  value={downloadInvoiceId}
                  onChange={(e) => setDownloadInvoiceId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select an invoice...</option>
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.id} - {inv.patientName} (Rs. {inv.totalAmount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-neutral-400 block font-bold">Invoice Number / ID</label>
                <input
                  type="text"
                  placeholder="e.g. INV-5601"
                  value={downloadInvoiceId}
                  onChange={(e) => setDownloadInvoiceId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDownloadModal(false)}
                  className="flex-1 rounded-xl border border-white/10 hover:bg-white/5 text-neutral-300 px-3 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!downloadInvoiceId || downloadingId === downloadInvoiceId}
                  onClick={async () => {
                    const targetInv = invoices.find((inv) => inv.id === downloadInvoiceId);
                    if (targetInv) {
                      await handleDownloadInvoice(targetInv);
                    } else if (hasApiAccessToken()) {
                      await handleDownloadInvoice({ id: downloadInvoiceId } as Invoice);
                    } else {
                      await handleDownloadInvoice({
                        id: downloadInvoiceId,
                        patientName: 'Walk-in Patient',
                        medicines: 'Medicine details',
                        totalAmount: 0,
                        paymentMethod: 'Cash',
                        paymentStatus: 'Paid',
                        date: new Date().toISOString().split('T')[0],
                      });
                    }
                    setShowDownloadModal(false);
                  }}
                  className="flex-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {downloadingId === downloadInvoiceId ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Downloading...
                    </>
                  ) : (
                    <>
                      <Download size={14} />
                      Download Invoice
                    </>
                  )}
                </button>
              </div>
            </div>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* View Particular Invoice Details Modal */}
      {viewingInvoice && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setViewingInvoice(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[90vh] overflow-y-auto w-[92%] sm:w-[620px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800 space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                  <Eye size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider">
                    Invoice Details — {viewingInvoice.invoiceNumber || viewingInvoice.id}
                  </h3>
                  <p className="text-[11px] text-neutral-500">Itemized billing breakdown & patient records</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingInvoice(null)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {loadingDetails ? (
              <div className="py-12 flex flex-col items-center justify-center space-y-2 text-neutral-500">
                <Loader2 size={24} className="animate-spin text-indigo-600" />
                <span className="text-xs font-semibold">Fetching invoice details...</span>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Information Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-neutral-50 p-3.5 rounded-xl border border-neutral-200/80">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Patient Name</span>
                    <span className="font-bold text-neutral-900 text-sm block truncate">
                      {viewingInvoice.patientName ? viewingInvoice.patientName.replace(/\s*\(?#\d+\)?/g, '').trim() : 'Walk-in Patient'}
                    </span>
                    {viewingInvoice.patientId && (
                      <span className="text-[10px] text-neutral-500 font-mono">ID: #{viewingInvoice.patientId}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Invoice Date</span>
                    <span className="font-mono font-semibold text-neutral-800">{viewingInvoice.date}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Prescription ID</span>
                    <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md inline-block">
                      {viewingInvoice.prescriptionId ? `Rx #${viewingInvoice.prescriptionId}` : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Payment Method</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md font-bold text-[11px] bg-white border border-neutral-200 text-neutral-800">
                      {viewingInvoice.paymentMethod}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Payment Status</span>
                    <StatusBadge status={viewingInvoice.paymentStatus} />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block mb-0.5">Invoice Number</span>
                    <span className="font-mono font-bold text-neutral-700 text-xs truncate block">
                      {viewingInvoice.invoiceNumber || viewingInvoice.id}
                    </span>
                  </div>
                </div>

                {/* Items Breakdown Table */}
                <div className="space-y-2">
                  <span className="text-[11px] uppercase font-bold text-neutral-500 tracking-wider">Itemized Medicines Breakdown</span>
                  <div className="rounded-xl border border-neutral-200 overflow-hidden">
                    <table className="w-full min-w-[720px] table-auto text-left text-xs">
                      <thead className="bg-neutral-50 border-b border-neutral-200 text-[10px] uppercase font-bold text-neutral-500">
                        <tr>
                          <th className="py-2.5 px-3">Medicine</th>
                          <th className="py-2.5 px-3 text-right">Unit Price</th>
                          <th className="py-2.5 px-3 text-center">Qty</th>
                          <th className="py-2.5 px-3 text-right">Total Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 bg-white">
                        {viewingInvoice.items && viewingInvoice.items.length > 0 ? (
                          viewingInvoice.items.map((it: any, idx: number) => (
                            <tr key={idx} className="hover:bg-neutral-50/50">
                              <td className="py-2.5 px-3 font-semibold text-neutral-900">{it.medicineName}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-neutral-700">Rs. {Number(it.unitPrice || 0).toFixed(2)}</td>
                              <td className="py-2.5 px-3 text-center font-mono font-bold text-neutral-800">{it.quantity}</td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                                Rs. {(it.totalPrice || it.lineTotal || (it.unitPrice * it.quantity)).toFixed(2)}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="py-3 px-3 text-neutral-600 italic text-center">
                              {viewingInvoice.medicines || 'Medicine breakdown unavailable.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Totals Breakdown */}
                <div className="rounded-xl bg-neutral-50 p-3.5 border border-neutral-200/80 space-y-1.5 font-mono">
                  {/* Subtotal */}
                  <div className="flex justify-between text-neutral-600 text-xs">
                    <span>Subtotal:</span>
                    <span className="text-neutral-800 font-semibold">
                      Rs. {Number(
                        viewingInvoice.subtotal ||
                        (viewingInvoice.items || []).reduce((sum: number, it: any) => sum + (Number(it.unitPrice || 0) * Number(it.quantity || 1)), 0)
                      ).toFixed(2)}
                    </span>
                  </div>

                  {/* Discount */}
                  {Boolean(viewingInvoice.discount || viewingInvoice.discountPercent) && (
                    <div className="flex justify-between text-neutral-600 text-xs">
                      <span>
                        Discount{viewingInvoice.discountPercent ? ` (${viewingInvoice.discountPercent}%)` : ''}:
                      </span>
                      <span className="text-rose-600 font-semibold">
                        -Rs. {Number(viewingInvoice.discount || 0).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Tax / GST */}
                  {Boolean(viewingInvoice.taxAmount || viewingInvoice.taxPercent) && (
                    <div className="flex justify-between text-neutral-600 text-xs">
                      <span>
                        GST / Tax{viewingInvoice.taxPercent ? ` (${viewingInvoice.taxPercent}%)` : ''}:
                      </span>
                      <span className="text-indigo-600 font-semibold">
                        +Rs. {Number(viewingInvoice.taxAmount || 0).toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Total Amount Paid */}
                  <div className="flex justify-between text-sm font-bold text-neutral-900 border-t border-neutral-200 pt-2 mt-1">
                    <span>Total Amount Paid:</span>
                    <span className="text-emerald-700 font-extrabold text-base">
                      Rs. {Number(viewingInvoice.paidAmount || viewingInvoice.totalAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setViewingInvoice(null)}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-sm cursor-pointer transition-all"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
      {/* Dispense API Response Body Modal / Sheet */}
      {lastDispenseResponse && (
        <Sheet
          open={showDispenseResponseModal}
          onOpenChange={(val) => {
            if (!val) setShowDispenseResponseModal(false);
          }}
        >
          <SheetContent className="bg-[#0b0f19] border-white/10 sm:max-w-[680px]">
            <SheetHeader className="border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-medium text-emerald-400 bg-emerald-500/20 border border-emerald-500/30">
                  Prescription Dispense Synced
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold text-slate-950 bg-emerald-400">
                  200 OK
                </span>
              </div>
              <SheetTitle className="text-base font-bold text-white mt-1">
                Dispense API Response Body
              </SheetTitle>
              <SheetCloseButton className="text-slate-300 hover:bg-white/5" />
            </SheetHeader>

            <SheetBody className="space-y-4 text-xs text-slate-300 py-4">
              {/* Context Summary Cards */}
              <div className="grid grid-cols-2 gap-3 bg-white/5 p-3.5 rounded-xl border border-white/10">
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Dispense Ref ID</p>
                  <p className="font-mono font-bold text-emerald-400 text-sm">{lastDispenseResponse.dispenseId}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Invoice ID</p>
                  <p className="font-mono font-bold text-indigo-400 text-sm">{lastDispenseResponse.invoiceId}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Patient Name</p>
                  <p className="font-bold text-white">{lastDispenseResponse.patientName}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Attending Doctor</p>
                  <p className="font-semibold text-slate-200">{lastDispenseResponse.doctorName}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Payment Mode & Status</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {lastDispenseResponse.paymentStatus}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-white/10 text-white">
                      {lastDispenseResponse.paymentMethod}
                    </span>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Dispensed Timestamp</p>
                  <p className="font-mono text-slate-300">{lastDispenseResponse.dispensedAt}</p>
                </div>
              </div>

              {/* Billed Itemized Table From Response Body */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h5 className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Dispensed Medicines Body Items ({lastDispenseResponse.items.length})
                  </h5>
                  <span className="text-[10px] text-emerald-400 font-mono">Synced with Backend Response</span>
                </div>
                <div className="rounded-xl border border-white/10 overflow-hidden bg-black/40">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-white/5 text-[10px] uppercase text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2.5 px-3">Medicine</th>
                        <th className="py-2.5 px-3">Batch & Expiry</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {lastDispenseResponse.items.map((it, idx) => (
                        <tr key={idx} className="hover:bg-white/5 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-white">{it.medicineName}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            <span className="text-amber-400">{it.batchNo}</span>
                            <span className="text-slate-400 block text-[9px]">{it.expiryDate}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-indigo-300">{it.quantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-300">Rs. {it.unitPrice.toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400">Rs. {it.totalPrice.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="bg-slate-900/90 p-3.5 rounded-xl border border-white/10 space-y-1.5 text-xs font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal:</span>
                  <span>Rs. {lastDispenseResponse.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Discount:</span>
                  <span>-Rs. {lastDispenseResponse.discountAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tax:</span>
                  <span>Rs. {lastDispenseResponse.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm text-emerald-400 pt-1.5 border-t border-white/10">
                  <span>Grand Total Billed:</span>
                  <span>Rs. {lastDispenseResponse.totalAmount.toFixed(2)}</span>
                </div>
              </div>

              {/* Raw Response JSON Accordion Toggle */}
              <div className="rounded-xl border border-white/10 overflow-hidden bg-black/50">
                <button
                  type="button"
                  onClick={() => setShowRawJsonPayload(!showRawJsonPayload)}
                  className="w-full p-3 text-left font-mono text-xs font-bold text-indigo-300 flex items-center justify-between hover:bg-white/5 transition-all"
                >
                  <span className="flex items-center gap-2">
                    <Code size={14} className="text-indigo-400" />
                    Raw Backend Response JSON Body
                  </span>
                  {showRawJsonPayload ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {showRawJsonPayload && (
                  <pre className="p-3 bg-slate-950 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-[220px] border-t border-white/10 leading-relaxed">
                    {JSON.stringify(lastDispenseResponse.rawResponse, null, 2)}
                  </pre>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    handlePrintInvoice({
                      id: lastDispenseResponse.invoiceId,
                      patientName: lastDispenseResponse.patientName,
                      medicines: lastDispenseResponse.items.map((i) => `${i.medicineName} (${i.quantity})`).join(', '),
                      totalAmount: lastDispenseResponse.totalAmount,
                      paymentMethod: lastDispenseResponse.paymentMethod as any,
                      paymentStatus: lastDispenseResponse.paymentStatus as any,
                      date: lastDispenseResponse.dispensedAt.split(',')[0],
                      discount: lastDispenseResponse.discountAmount,
                      items: lastDispenseResponse.items.map((i) => ({
                        medicineId: i.medicineId,
                        medicineName: i.medicineName,
                        unitPrice: i.unitPrice,
                        quantity: i.quantity,
                      })),
                    });
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 font-bold text-xs flex items-center justify-center gap-2 hover:bg-indigo-500/20 transition-all cursor-pointer"
                >
                  <Printer size={14} />
                  Print Invoice
                </button>

                <button
                  type="button"
                  onClick={() => setShowDispenseResponseModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center transition-all cursor-pointer"
                >
                  Close Body View
                </button>
              </div>
            </SheetBody>
          </SheetContent>
        </Sheet>
      )}
    </ResponsiveLayout>
  );
}
