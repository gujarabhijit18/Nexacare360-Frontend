import { useMemo, useState, useEffect } from 'react';
import { Plus, Trash2, AlertCircle, X, Download, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InvoiceModal, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import type { InvoiceItem } from '../types';
import { getApiErrorMessage, downloadPharmacyInvoiceApi } from '@/api/api';

export function PharmacyBillingPage() {
  const { medicines, invoices, addInvoice, completePrescription, patients, prescriptions } = usePharmacy();
  const location = useLocation();

  const prefilled = location.state?.prefilledInvoice;
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState(prefilled?.prescriptionId ?? '');
  const [patientName, setPatientName] = useState(prefilled?.patientName ?? 'None');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Card' | 'UPI'>('Cash');
  const [items, setItems] = useState<InvoiceItem[]>(() => {
    if (prefilled?.items && prefilled.items.length > 0) {
      return prefilled.items;
    }
    if (medicines.length > 0) {
      return [
        {
          medicineId: medicines[0].id,
          medicineName: medicines[0].name,
          unitPrice: medicines[0].price,
          quantity: 1,
        },
      ];
    }
    return [];
  });
  const [taxPercent, setTaxPercent] = useState<number | ''>(5);
  const [discountPercent, setDiscountPercent] = useState<number | ''>(0);
  const taxWarning = taxPercent !== '' && Number(taxPercent) < 0 ? 'Tax percentage cannot be negative.' : null;
  const discountWarning = discountPercent !== '' && Number(discountPercent) < 0 ? 'Discount percentage cannot be negative.' : null;
  const [showPreview, setShowPreview] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);
  const [createdInvoiceId, setCreatedInvoiceId] = useState<string | null>(null);

  const handleDownloadInvoice = async (invoiceId: string) => {
    setDownloadingInvoiceId(invoiceId);
    setValidationError(null);
    
    let dbId = invoiceId;
    if (invoiceId.startsWith('INV-')) {
      const num = Number(invoiceId.replace(/\D/g, ''));
      if (!isNaN(num) && num > 5600) {
        dbId = String(num - 5600);
      }
    }

    try {
      const blob = await downloadPharmacyInvoiceApi(dbId);
      const downloadUrl = URL.createObjectURL(blob);
      const element = document.createElement('a');
      element.href = downloadUrl;
      element.download = `${invoiceId}_Receipt.pdf`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.warn("API invoice download failed, falling back to local receipt generation:", err);
      // Fallback local HTML receipt generation
      const invoiceRow = invoices.find(inv => inv.id === invoiceId);
      if (!invoiceRow) {
        setValidationError("Invoice details not found.");
        setDownloadingInvoiceId(null);
        return;
      }
      
      const htmlContent = `
<html>
<head>
  <style>
    body { font-family: system-ui, sans-serif; padding: 30px; background: #fafafa; color: #1e293b; }
    .card { max-width: 600px; margin: auto; background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); border: 1px solid #e2e8f0; }
    .header { border-bottom: 2px solid #5B2D6E; padding-bottom: 15px; margin-bottom: 20px; }
    .title { font-size: 22px; font-weight: bold; color: #5B2D6E; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; font-size: 14px; }
    .section-title { font-weight: bold; text-transform: uppercase; font-size: 11px; color: #64748b; margin-bottom: 5px; }
    .medicines-box { background: #f8fafc; border: 1px solid #f1f5f9; padding: 15px; border-radius: 8px; margin-bottom: 20px; font-size: 14px; }
    .flex-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
    .total-box { display: flex; justify-content: space-between; font-weight: bold; font-size: 16px; border-top: 2px solid #e2e8f0; padding-top: 10px; margin-top: 10px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="title">NexaCare AI 360 - Pharmacy Receipt</div>
      <div style="font-size: 12px; color: #64748b; margin-top: 5px;">Invoice Number: ${invoiceRow.id} | Date: ${invoiceRow.date}</div>
    </div>
    <div class="grid">
      <div>
        <div class="section-title">Patient Name</div>
        <div>${invoiceRow.patientName}</div>
      </div>
      <div>
        <div class="section-title">Payment Method</div>
        <div>${invoiceRow.paymentMethod}</div>
      </div>
    </div>
    <div class="section-title">Medicines / Items</div>
    <div class="medicines-box">
      <div style="line-height: 1.6; white-space: pre-line;">${invoiceRow.medicines}</div>
    </div>
    <div>
      <div class="flex-row">
        <span>Subtotal</span>
        <span>Rs. ${(invoiceRow.totalAmount + (invoiceRow.discount || 0)).toFixed(2)}</span>
      </div>
      <div class="flex-row" style="color: #ef4444;">
        <span>Discount</span>
        <span>- Rs. ${(invoiceRow.discount || 0).toFixed(2)}</span>
      </div>
      <div class="total-box">
        <span>Grand Total</span>
        <span style="color: #10b981;">Rs. ${invoiceRow.totalAmount.toFixed(2)}</span>
      </div>
    </div>
  </div>
</body>
</html>
      `;
      
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const downloadUrl = URL.createObjectURL(blob);
      const element = document.createElement('a');
      element.href = downloadUrl;
      element.download = `${invoiceId}_Receipt.html`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
      URL.revokeObjectURL(downloadUrl);
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  useEffect(() => {
    if (validationError) {
      const timer = setTimeout(() => {
        setValidationError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [validationError]);

  useEffect(() => {
    if (items.length === 0 && medicines.length > 0 && !prefilled) {
      setItems([
        {
          medicineId: medicines[0].id,
          medicineName: medicines[0].name,
          unitPrice: medicines[0].price,
          quantity: 1,
        },
      ]);
    }
  }, [medicines, prefilled, items.length]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );
  const total = subtotal + (subtotal * Number(taxPercent)) / 100 - (subtotal * Number(discountPercent)) / 100;

  return (
    <div className="space-y-6">
      <PageHeader title="Billing & Payments" subtitle="Generate medicine invoices with tax and discount calculations" />

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-4">
        <h3 className="text-sm font-bold text-white">Create Invoice</h3>

        {validationError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/80 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2.5 shadow-lg animate-in fade-in duration-200">
            <div className="flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0 text-rose-450" />
              <span className="font-bold text-rose-100">{validationError}</span>
            </div>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="p-1 hover:bg-white/5 rounded-lg text-rose-200 hover:text-rose-100 transition-all shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={selectedPrescriptionId}
            onChange={(e) => {
              const presId = e.target.value;
              setSelectedPrescriptionId(presId);
              if (presId) {
                const pres = prescriptions.find((p) => p.id === presId);
                if (pres) {
                  const patientObj = patients.find(
                    (p: any) => (p.name || `${p.first_name} ${p.last_name}`).toLowerCase() === pres.patientName.toLowerCase()
                  );
                  const prefilledPatientName = patientObj
                    ? `${patientObj.name || `${patientObj.first_name} ${patientObj.last_name}`} (#${patientObj.id})`
                    : pres.patientName;
                  setPatientName(prefilledPatientName);

                  const invoiceItems = pres.medicines.map((medName) => {
                    const med = medicines.find((m) => m.name.toLowerCase() === medName.toLowerCase());
                    return {
                      medicineId: med?.id ?? `MED-TEMP-${Date.now()}`,
                      medicineName: med?.name ?? medName,
                      unitPrice: med?.price ?? 50,
                      quantity: 1,
                    };
                  });
                  setItems(invoiceItems);
                }
              } else {
                setPatientName('None');
                if (medicines.length > 0) {
                  setItems([
                    {
                      medicineId: medicines[0].id,
                      medicineName: medicines[0].name,
                      unitPrice: medicines[0].price,
                      quantity: 1,
                    },
                  ]);
                } else {
                  setItems([]);
                }
              }
            }}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Select Prescription (None)</option>
            {prescriptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} ({p.patientName})
              </option>
            ))}
          </select>
          <select
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            disabled={!!selectedPrescriptionId}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="None">None</option>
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
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as 'Cash' | 'Card' | 'UPI')}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option>Cash</option>
            <option>Card</option>
            <option>UPI</option>
          </select>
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
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 text-xs font-bold px-3 py-2 disabled:opacity-40"
          >
            <Plus size={13} />
            Add Medicine
          </button>
        </div>

        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={`${item.medicineId}-${index}`} className="grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
              <select
                value={item.medicineId}
                onChange={(e) => {
                  const med = medicines.find((m) => m.id === e.target.value);
                  if (!med) return;
                  setItems((prev) =>
                    prev.map((row, rowIndex) =>
                      rowIndex === index
                        ? { ...row, medicineId: med.id, medicineName: med.name, unitPrice: med.price }
                        : row
                    )
                  );
                }}
                className="md:col-span-2 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                {medicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>
                    {medicine.name} (Available: {medicine.quantity})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={item.quantity}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((row, rowIndex) =>
                      rowIndex === index ? { ...row, quantity: Number(e.target.value) } : row
                    )
                  )
                }
                className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <span className="text-xs text-slate-300">Rs. {item.unitPrice * item.quantity}</span>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.filter((_, rowIndex) => rowIndex !== index))}
                className="justify-self-start md:justify-self-end p-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="text-slate-400">
            Tax %
            <input
              type="number"
              min={0}
              value={taxPercent}
              onChange={(e) => {
                const val = e.target.value;
                setTaxPercent(val === '' ? '' : Number(val));
              }}
              className={`mt-1 w-full rounded-lg border bg-black/30 px-3 py-2 text-slate-200 focus:outline-none ${taxWarning ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-indigo-500'
                }`}
            />
            {taxWarning && (
              <span className="text-[9px] text-rose-400 font-semibold mt-1 block">
                {taxWarning}
              </span>
            )}
          </label>
          <label className="text-slate-400">
            Discount %
            <input
              type="number"
              min={0}
              value={discountPercent}
              onChange={(e) => {
                const val = e.target.value;
                setDiscountPercent(val === '' ? '' : Number(val));
              }}
              className={`mt-1 w-full rounded-lg border bg-black/30 px-3 py-2 text-slate-200 focus:outline-none ${discountWarning ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/10 focus:border-indigo-500'
                }`}
            />
            {discountWarning && (
              <span className="text-[9px] text-rose-400 font-semibold mt-1 block">
                {discountWarning}
              </span>
            )}
          </label>
          <div className="md:col-span-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 flex items-center justify-between">
            <span className="text-slate-300">Final Amount</span>
            <span className="text-white font-bold">Rs. {total.toFixed(2)}</span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setValidationError(null);

              if (!selectedPrescriptionId) {
                setValidationError('Please select a prescription.');
                return;
              }
              if (!patientName || patientName === 'None') {
                setValidationError('Please select a patient.');
                return;
              }

              if (Number(taxPercent) < 0) {
                setValidationError('Tax percentage cannot be negative.');
                return;
              }
              if (Number(discountPercent) < 0) {
                setValidationError('Discount percentage cannot be negative.');
                return;
              }

              if (items.length === 0) {
                setValidationError('Please add at least one medicine to the invoice.');
                return;
              }

              // Validate stock levels
              let hasStockError = false;
              for (const item of items) {
                const med = medicines.find((m) => m.id === item.medicineId);
                if (!med) {
                  setValidationError(`Medicine "${item.medicineName}" not found in catalog.`);
                  hasStockError = true;
                  break;
                }
                if (med.quantity < item.quantity) {
                  setValidationError(`Insufficient stock for "${item.medicineName}". Available: ${med.quantity}.`);
                  hasStockError = true;
                  break;
                }
                if (med.status === 'Expired') {
                  setValidationError(`Medicine "${item.medicineName}" is expired and cannot be sold.`);
                  hasStockError = true;
                  break;
                }
              }
              if (hasStockError) return;

              // Generate invoice in context
              (async () => {
                try {
                  const subtotalVal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
                  const discountVal = (subtotalVal * Number(discountPercent)) / 100;

                  const generated = await addInvoice(
                    {
                      patientName,
                      medicines: items.map((item) => item.medicineName).join(', '),
                      totalAmount: Number(total.toFixed(2)),
                      paymentMethod,
                      discount: Number(discountVal.toFixed(2)),
                    },
                    items.map((item) => ({ medicineId: item.medicineId, quantity: item.quantity })),
                    selectedPrescriptionId || undefined
                  );
                  if (generated) {
                    setCreatedInvoiceId(generated.id);
                  }

                  // Mark prescription completed if selected
                  if (selectedPrescriptionId) {
                    completePrescription(selectedPrescriptionId);
                  }

                  setShowPreview(true);
                } catch (err: any) {
                  console.error("Failed to generate invoice:", err);
                  setValidationError(getApiErrorMessage(err) || "Failed to create invoice. Please check details.");
                }
              })();
            }}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs font-bold"
          >
            Generate Invoice
          </button>
        </div>
      </div>

      <DataTable
        rows={invoices}
        pageSize={5}
        columns={[
          { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
          { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
          { key: 'medicines', header: 'Medicines', render: (row) => row.medicines },
          { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
          { key: 'discount', header: 'Discount', render: (row) => row.discount !== undefined ? `Rs. ${row.discount}` : 'Rs. 0' },
          { key: 'method', header: 'Method', render: (row) => row.paymentMethod },
          { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          { key: 'date', header: 'Date', render: (row) => row.date },
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={downloadingInvoiceId === row.id}
                  onClick={() => handleDownloadInvoice(row.id)}
                  className="p-1 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60 flex items-center justify-center cursor-pointer"
                  title="Download Invoice"
                >
                  {downloadingInvoiceId === row.id ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Download size={12} />
                  )}
                </button>
              </div>
            ),
          },
        ]}
      />

      <InvoiceModal
        open={showPreview}
        patientName={patientName}
        items={items}
        taxPercent={Number(taxPercent)}
        discountPercent={Number(discountPercent)}
        onClose={() => { setShowPreview(false); setCreatedInvoiceId(null); }}
        onDownload={() => { if (createdInvoiceId) handleDownloadInvoice(createdInvoiceId); }}
        isDownloading={downloadingInvoiceId === createdInvoiceId && createdInvoiceId !== null}
      />
    </div>
  );
}
