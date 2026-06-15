import { AlertTriangle, ClipboardList, IndianRupee, Package, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { usePharmacy } from '../context/PharmacyContext';
import {
  DataTable,
  ReportChart,
  StatCard,
  StatusBadge,
} from '../components';
import {
  dailySalesReport,
  inventoryStatusDistribution,
  monthlySalesReport,
} from '../data';

export function PharmacyDashboardPage() {
  const { medicines, invoices, prescriptions, purchases, suppliers } = usePharmacy();

  const lowStock = medicines.filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock').length;
  const expired = medicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon').length;
  
  const todayDate = new Date().toISOString().split('T')[0];
  const todaySales = invoices
    .filter((i) => (i.date === todayDate || i.date === '2026-05-27') && i.paymentStatus === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  const baseMonthlySales = monthlySalesReport[monthlySalesReport.length - 1]?.sales ?? 0;
  const newInvoicesSales = invoices
    .filter((i) => i.date === todayDate && i.paymentStatus === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const monthlySales = baseMonthlySales + newInvoicesSales;

  const pendingPO = purchases.filter((p) => p.deliveryStatus !== 'Delivered').length;

  return (
    <div className="space-y-6">
      <PageHeader title="Pharmacy Dashboard" subtitle="Centralized pharmacy operations and insights" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={`${medicines.length}`} hint="Current catalog count" icon={Package} />
        <StatCard title="Low Stock Alerts" value={`${lowStock}`} hint="Needs reorder attention" icon={AlertTriangle} />
        <StatCard title="Expired Alerts" value={`${expired}`} hint="Near expiry and expired" icon={ClipboardList} />
        <StatCard title="Today Sales" value={`Rs. ${todaySales.toLocaleString()}`} hint="Paid invoices only" icon={IndianRupee} />
        <StatCard title="Monthly Sales" value={`Rs. ${monthlySales.toLocaleString()}`} hint="Current month revenue" icon={Wallet} />
        <StatCard title="Pending Purchases" value={`${pendingPO}`} hint="Awaiting completion" icon={Truck} />
        <StatCard title="Total Suppliers" value={`${suppliers.length}`} hint="Active + inactive partners" icon={ShoppingCart} />
        <StatCard title="Prescriptions" value={`${prescriptions.length}`} hint="Today and backlog queue" icon={ClipboardList} />
      </div>

      {/* Expiry and Stock Alert Banner */}
      {(expired > 0 || lowStock > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {expired > 0 && (
            <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                <AlertTriangle size={16} />
                <span>EXPIRED / EXPIRING SOON MEDICINES ({expired})</span>
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1.5 text-xs">
                {medicines
                  .filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon')
                  .slice(0, 5)
                  .map((m) => (
                    <div key={m.id} className="flex justify-between items-center text-slate-350 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
                      <span>{m.name} <span className="text-[10px] text-slate-500">({m.batchNumber})</span></span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${m.status === 'Expired' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>{m.expiryDate}</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
          {lowStock > 0 && (
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                <AlertTriangle size={16} />
                <span>LOW STOCK / OUT OF STOCK ({lowStock})</span>
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1.5 text-xs">
                {medicines
                  .filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock')
                  .slice(0, 5)
                  .map((m) => (
                    <div key={m.id} className="flex justify-between items-center text-slate-350 bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
                      <span>{m.name}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${m.status === 'Out of Stock' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>{m.quantity} Left</span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReportChart title="Today Sales Trend" type="bar" data={dailySalesReport} xKey="label" yKey="sales" />
        <ReportChart title="Monthly Sales Trend" type="line" data={monthlySalesReport} xKey="month" yKey="sales" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-1">
          <ReportChart
            title="Inventory Status Mix"
            type="pie"
            data={inventoryStatusDistribution}
            pieNameKey="name"
            pieValueKey="value"
          />
        </div>
        <div className="xl:col-span-2 rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
          <h3 className="text-sm font-bold text-white mb-3">Inventory Health Progress</h3>
          <div className="space-y-3">
            {inventoryStatusDistribution.map((entry) => {
              const total = inventoryStatusDistribution.reduce((sum, item) => sum + item.value, 0);
              const width = (entry.value / total) * 100;
              return (
                <div key={entry.name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">{entry.name}</span>
                    <span className="text-slate-400">{entry.value}</span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${width}%`, backgroundColor: entry.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <DataTable
          rows={invoices.slice(0, 4)}
          columns={[
            { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
            { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
            { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          ]}
          emptyText="No recent invoices."
        />
        <DataTable
          rows={prescriptions.slice(0, 4)}
          columns={[
            { key: 'id', header: 'Prescription', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
            { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
            { key: 'doctor', header: 'Doctor', render: (row) => row.doctorName },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.status} /> },
          ]}
          emptyText="No recent prescriptions."
        />
      </div>
    </div>
  );
}
