import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PharmacyMedicinesPage } from './PharmacyMedicinesPage';
import { PharmacyPurchasesPage } from './PharmacyPurchasesPage';

export function PharmacyInventoryPage() {
  const [activeTab, setActiveTab] = useState<'medicines' | 'purchases'>('medicines');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Inventory Management" subtitle="Track stock movement, threshold alerts and expiry pipeline" />
      </div>

      <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 self-start">
        {[
          { id: 'medicines', label: 'Medicines List' },
          { id: 'purchases', label: 'Purchase Orders' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'medicines' && (
        <PharmacyMedicinesPage hideHeader />
      )}

      {activeTab === 'purchases' && (
        <PharmacyPurchasesPage hideHeader />
      )}
    </div>
  );
}
