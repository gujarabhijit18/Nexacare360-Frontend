import { AlertTriangle, ClipboardList, IndianRupee, Package, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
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
  pharmacyInvoices,
  pharmacyMedicines,
  pharmacyPrescriptions,
  pharmacyPurchases,
  pharmacySuppliers,
} from '../data';

export function PharmacyDashboardPage() {
  const lowStock = pharmacyMedicines.filter((m) => m.status === 'Low Stock' || m.status === 'Out of Stock').length;
  const expired = pharmacyMedicines.filter((m) => m.status === 'Expired' || m.status === 'Expiring Soon').length;
  const todaySales = pharmacyInvoices
    .filter((i) => i.date === '2026-05-27' && i.paymentStatus === 'Paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const monthlySales = monthlySalesReport[monthlySalesReport.length - 1]?.sales ?? 0;
  const pendingPO = pharmacyPurchases.filter((p) => p.deliveryStatus !== 'Delivered').length;

  return (
    <div className="space-y-6">
      <PageHeader title="Pharmacy Dashboard" subtitle="Centralized pharmacy operations and insights" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={`${pharmacyMedicines.length}`} hint="Current catalog count" icon={Package} />
        <StatCard title="Low Stock Alerts" value={`${lowStock}`} hint="Needs reorder attention" icon={AlertTriangle} />
        <StatCard title="Expired Alerts" value={`${expired}`} hint="Near expiry and expired" icon={ClipboardList} />
        <StatCard title="Today Sales" value={`Rs. ${todaySales.toLocaleString()}`} hint="Paid invoices only" icon={IndianRupee} />
        <StatCard title="Monthly Sales" value={`Rs. ${monthlySales.toLocaleString()}`} hint="Current month revenue" icon={Wallet} />
        <StatCard title="Pending Purchases" value={`${pendingPO}`} hint="Awaiting completion" icon={Truck} />
        <StatCard title="Total Suppliers" value={`${pharmacySuppliers.length}`} hint="Active + inactive partners" icon={ShoppingCart} />
        <StatCard title="Prescriptions" value={`${pharmacyPrescriptions.length}`} hint="Today and backlog queue" icon={ClipboardList} />
      </div>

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
          rows={pharmacyInvoices.slice(0, 4)}
          columns={[
            { key: 'id', header: 'Invoice', render: (row) => <span className="font-semibold text-indigo-300">{row.id}</span> },
            { key: 'patient', header: 'Patient', render: (row) => <span className="text-white">{row.patientName}</span> },
            { key: 'amount', header: 'Amount', render: (row) => `Rs. ${row.totalAmount}` },
            { key: 'status', header: 'Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
          ]}
          emptyText="No recent invoices."
        />
        <DataTable
          rows={pharmacyPrescriptions.slice(0, 4)}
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
