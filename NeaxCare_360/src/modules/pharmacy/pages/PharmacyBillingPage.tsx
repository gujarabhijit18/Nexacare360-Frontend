import { useMemo, useState, useEffect } from 'react';
import { Plus, Trash2, AlertCircle, X, Download, Loader2 } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, InvoiceModal, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import type { InvoiceItem, Invoice } from '../types';
import { getApiErrorMessage, downloadPharmacyInvoiceApi, hasApiAccessToken } from '@/api/api';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';

export function PharmacyBillingPage() {
  const { medicines, invoices, addInvoice, completePrescription, patients, prescriptions } = usePharmacy();
  const location = useLocation();

  const [downloadingId, setDownloadingId] = useState<string | number | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [downloadInvoiceId, setDownloadInvoiceId] = useState('');

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    if (invoices.length > 0 && !downloadInvoiceId) {
      setDownloadInvoiceId(invoices[0].id);
    }
  }, [invoices, downloadInvoiceId]);

  const handleDownloadInvoice = async (invoice: Invoice) => {
    setDownloadingId(invoice.id);
    showToast(`Initiating invoice download for ${invoice.id}...`, 'success');

    try {
      if (hasApiAccessToken() && invoice.dbId) {
        const blob = await downloadPharmacyInvoiceApi(invoice.dbId);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${invoice.id}_Invoice.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        showToast(`Invoice downloaded successfully for ${invoice.id}`, 'success');
        setDownloadingId(null);
        return;
      }
    } catch (err) {
      console.error('API invoice download failed, falling back to local generation:', err);
    }

    try {
      const itemsList = invoice.items && invoice.items.length > 0 ? invoice.items : (() => {
        const parts = invoice.medicines.split(',').map(m => m.trim()).filter(Boolean);
        return parts.map((part, idx) => {
          const match = part.match(/(.+?)\s*\((\d+)\)/);
          const medicineName = match ? match[1] : part;
          const quantity = match ? Number(match[2]) : 1;
          return {
            medicineId: `M-${idx}`,
            medicineName,
            unitPrice: 100,
            quantity,
          };
        });
      })();

      const subtotalVal = itemsList.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const discountVal = invoice.discount ?? 0;
      const taxPercentVal = invoice.taxPercent ?? 5;
      const taxVal = (subtotalVal * taxPercentVal) / 100;
      const finalAmountVal = invoice.totalAmount || (subtotalVal + taxVal - discountVal);

      const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pharmacy Invoice - ${invoice.id}</title>
    <style>
        body {
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
            background-color: #0b0f19;
            color: #f1f5f9;
            margin: 0;
            padding: 40px 20px;
        }
        .container {
            max-width: 800px;
            margin: 0 auto;
            background: rgba(15, 23, 42, 0.6);
            border: 1px solid rgba(255, 255, 255, 0.05);
            border-radius: 16px;
            padding: 40px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            backdrop-filter: blur(10px);
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 1px solid rgba(255, 255, 255, 0.05);
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .logo-section h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 800;
            background: linear-gradient(135deg, #818cf8 0%, #c084fc 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .logo-section p {
            margin: 4px 0 0 0;
            color: #94a3b8;
            font-size: 12px;
        }
        .invoice-details {
            text-align: right;
        }
        .invoice-details h2 {
            margin: 0;
            font-size: 20px;
            color: #818cf8;
        }
        .invoice-details p {
            margin: 4px 0;
            color: #94a3b8;
            font-size: 12px;
        }
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 40px;
        }
        .info-card {
            background: rgba(255, 255, 255, 0.02);
            border: 1px solid rgba(255, 255, 255, 0.03);
            border-radius: 12px;
            padding: 16px;
        }
        .info-card h3 {
            margin: 0 0 8px 0;
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
        }
        .info-card p {
            margin: 4px 0;
            font-size: 13px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 30px;
        }
        th, td {
            padding: 12px 16px;
            text-align: left;
            border-bottom: 1px solid rgba(255, 255, 255, 0.05);
        }
        th {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: #64748b;
            background: rgba(0, 0, 0, 0.2);
        }
        td {
            font-size: 13px;
        }
        .text-right {
            text-align: right;
        }
        .totals-section {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 40px;
        }
        .totals-table {
            width: 300px;
            margin-bottom: 0;
        }
        .totals-table td {
            padding: 8px 16px;
            border-bottom: none;
        }
        .totals-table tr.grand-total td {
            font-weight: 700;
            font-size: 16px;
            color: #34d399;
            border-top: 1px solid rgba(255, 255, 255, 0.1);
            padding-top: 12px;
        }
        .footer {
            text-align: center;
            border-top: 1px solid rgba(255, 255, 255, 0.05);
            padding-top: 20px;
            margin-top: 40px;
            color: #64748b;
            font-size: 11px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo-section">
                <h1>NexaCare AI 360</h1>
                <p>Advanced Pharmacy Billing & Payments</p>
            </div>
            <div class="invoice-details">
                <h2>INVOICE</h2>
                <p><strong>Invoice No:</strong> ${invoice.id}</p>
                <p><strong>Date:</strong> ${invoice.date}</p>
            </div>
        </div>

        <div class="info-grid">
            <div class="info-card">
                <h3>Billed To</h3>
                <p><strong>Patient Name:</strong> ${invoice.patientName.replace(/\s*\(?#\d+\)?/g, '').trim()}</p>
                <p><strong>Payment Status:</strong> ${invoice.paymentStatus}</p>
                <p><strong>Payment Method:</strong> ${invoice.paymentMethod}</p>
            </div>
            <div class="info-card">
                <h3>Issued By</h3>
                <p><strong>NexaCare AI Pharmacy</strong></p>
                <p>Hospital Wing B, Floor 1</p>
                <p>info@nexacare360.com</p>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Medicine Details</th>
                    <th class="text-right">Unit Price</th>
                    <th class="text-right">Qty</th>
                    <th class="text-right">Total</th>
                </tr>
            </thead>
            <tbody>
                ${itemsList.map(item => `
                    <tr>
                        <td>${item.medicineName}</td>
                        <td class="text-right">Rs. ${Number(item.unitPrice).toFixed(2)}</td>
                        <td class="text-right">${item.quantity}</td>
                        <td class="text-right">Rs. ${(item.unitPrice * item.quantity).toFixed(2)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div class="totals-section">
            <table class="totals-table">
                <tr>
                    <td>Subtotal:</td>
                    <td class="text-right">Rs. ${subtotalVal.toFixed(2)}</td>
                </tr>
                <tr>
                    <td>Tax (${taxPercentVal}%):</td>
                    <td class="text-right">Rs. ${taxVal.toFixed(2)}</td>
                </tr>
                <tr>
                    <td>Discount:</td>
                    <td class="text-right">-Rs. ${discountVal.toFixed(2)}</td>
                </tr>
                <tr class="grand-total">
                    <td>Grand Total:</td>
                    <td class="text-right">Rs. ${finalAmountVal.toFixed(2)}</td>
                </tr>
            </table>
        </div>

        <div class="footer">
            <p>Thank you for choosing NexaCare. This is a computer-generated invoice and requires no signature.</p>
        </div>
    </div>
</body>
</html>
      `;

      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.id}_Invoice.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showToast(`Invoice downloaded successfully for ${invoice.id}`, 'success');
    } catch (err) {
      console.error('Fallback invoice generation failed:', err);
      showToast('Failed to download invoice', 'error');
    } finally {
      setDownloadingId(null);
    }
  };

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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-2">
        <PageHeader title="Billing & Payments" subtitle="Generate medicine invoices with tax and discount calculations" />
        <button
          type="button"
          onClick={() => setShowDownloadModal(true)}
          className="self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/20 shadow-lg cursor-pointer"
        >
          <Download size={14} />
          Download Pharmacy Invoice
        </button>
      </div>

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

                  await addInvoice(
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
              <button
                type="button"
                onClick={() => handleDownloadInvoice(row)}
                disabled={downloadingId === row.id}
                className="p-1.5 rounded-lg border border-indigo-500/20 bg-indigo-500/5 text-indigo-300 hover:bg-indigo-500/20 hover:text-indigo-200 disabled:opacity-40 transition-all flex items-center justify-center gap-1 cursor-pointer"
                title="Download Invoice"
              >
                {downloadingId === row.id ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Download size={13} />
                )}
              </button>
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
        onClose={() => setShowPreview(false)}
        onDownload={() => {
          if (invoices.length > 0) {
            handleDownloadInvoice(invoices[0]);
          } else {
            handleDownloadInvoice({
              id: `INV-TEMP-${Date.now()}`,
              patientName,
              medicines: items.map(it => `${it.medicineName} (${it.quantity})`).join(', '),
              totalAmount: total,
              paymentMethod,
              paymentStatus: 'Paid',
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
            <SheetCloseButton className="text-slate-300 hover:bg-white/5" />
          </SheetHeader>
          <SheetBody>
            <div className="space-y-4 text-xs text-slate-300">
              <p className="text-slate-400">Select a recent invoice or enter a custom invoice number to download.</p>
              
              <div className="space-y-2">
                <label className="text-slate-400 block font-bold">Recent Invoices</label>
                <select
                  value={downloadInvoiceId}
                  onChange={(e) => setDownloadInvoiceId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
                <label className="text-slate-400 block font-bold">Invoice Number / ID</label>
                <input
                  type="text"
                  placeholder="e.g. INV-5601"
                  value={downloadInvoiceId}
                  onChange={(e) => setDownloadInvoiceId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDownloadModal(false)}
                  className="flex-1 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!downloadInvoiceId || downloadingId === downloadInvoiceId}
                  onClick={async () => {
                    const targetInv = invoices.find(inv => inv.id === downloadInvoiceId);
                    if (targetInv) {
                      await handleDownloadInvoice(targetInv);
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

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-6 left-6 z-50 p-4 rounded-xl shadow-lg flex items-center gap-2 border text-xs font-semibold ${
          toast.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
