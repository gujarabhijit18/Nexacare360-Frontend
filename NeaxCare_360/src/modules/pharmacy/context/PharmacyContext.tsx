import React, { createContext, useContext, useState } from 'react';
import type {
  Medicine,
  Invoice,
  Prescription,
  Supplier,
  PurchaseOrder,
  InventoryMovement,
} from '../types';
import {
  pharmacyMedicines as initialMedicines,
  pharmacyInvoices as initialInvoices,
  pharmacyPrescriptions as initialPrescriptions,
  pharmacyPurchases as initialPurchases,
  pharmacySuppliers as initialSuppliers,
  inventoryMovements as initialMovements,
} from '../data';

interface PharmacyContextType {
  medicines: Medicine[];
  invoices: Invoice[];
  prescriptions: Prescription[];
  purchases: PurchaseOrder[];
  suppliers: Supplier[];
  stockMovements: InventoryMovement[];

  // Medicine Actions
  addMedicine: (med: Omit<Medicine, 'status'>) => void;
  updateMedicine: (med: Medicine) => void;
  deleteMedicine: (id: string) => void;

  // Inventory/Stock Actions
  addStockMovement: (medId: string, type: 'Stock In' | 'Stock Out', quantity: number, reference: string) => void;

  // Invoice/Billing Actions
  addInvoice: (invoice: Omit<Invoice, 'id' | 'date' | 'paymentStatus'>, items: { medicineId: string; quantity: number }[]) => void;

  // Prescription Actions
  completePrescription: (id: string) => void;

  // Supplier Actions
  addSupplier: (supplier: Supplier) => void;
  updateSupplier: (supplier: Supplier) => void;
  deleteSupplier: (id: string) => void;

  // Purchase Actions
  createPurchaseOrder: (supplierName: string, items: { medicineId: string; quantity: number; price: number }[]) => void;
  receivePurchaseOrder: (id: string) => void;
}

const PharmacyContext = createContext<PharmacyContextType | undefined>(undefined);

// Helper to determine status based on quantity and expiry
const getMedicineStatus = (qty: number, expiry: string): Medicine['status'] => {
  if (qty === 0) return 'Out of Stock';
  const today = new Date();
  const expDate = new Date(expiry);
  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'Expired';
  if (diffDays <= 60) return 'Expiring Soon'; // next 2 months
  if (qty <= 50) return 'Low Stock';
  return 'In Stock';
};

export const PharmacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [medicines, setMedicines] = useState<Medicine[]>(() =>
    initialMedicines.map((m) => ({ ...m, status: getMedicineStatus(m.quantity, m.expiryDate) }))
  );
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>(initialPurchases);
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSuppliers);
  const [stockMovements, setStockMovements] = useState<InventoryMovement[]>(initialMovements);

  // Medicine CRUD
  const addMedicine = (med: Omit<Medicine, 'status'>) => {
    const status = getMedicineStatus(med.quantity, med.expiryDate);
    const newMed: Medicine = { ...med, status };
    setMedicines((prev) => [newMed, ...prev]);

    // Automatically log stock movement for initial quantity if > 0
    if (med.quantity > 0) {
      const movement: InventoryMovement = {
        id: `MOV-${Date.now()}`,
        medicineId: med.id,
        medicineName: med.name,
        type: 'Stock In',
        quantity: med.quantity,
        date: new Date().toISOString().split('T')[0],
        reference: 'Initial Inventory Setup',
      };
      setStockMovements((prev) => [movement, ...prev]);
    }
  };

  const updateMedicine = (updatedMed: Medicine) => {
    const status = getMedicineStatus(updatedMed.quantity, updatedMed.expiryDate);
    setMedicines((prev) =>
      prev.map((m) => {
        if (m.id === updatedMed.id) {
          // If quantity changes, log stock movement
          const diff = updatedMed.quantity - m.quantity;
          if (diff !== 0) {
            const movement: InventoryMovement = {
              id: `MOV-${Date.now()}`,
              medicineId: updatedMed.id,
              medicineName: updatedMed.name,
              type: diff > 0 ? 'Stock In' : 'Stock Out',
              quantity: Math.abs(diff),
              date: new Date().toISOString().split('T')[0],
              reference: 'Manual Stock Update',
            };
            setStockMovements((movements) => [movement, ...movements]);
          }
          return { ...updatedMed, status };
        }
        return m;
      })
    );
  };

  const deleteMedicine = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id));
  };

  // Stock Adjustments
  const addStockMovement = (medId: string, type: 'Stock In' | 'Stock Out', quantity: number, reference: string) => {
    const med = medicines.find((m) => m.id === medId);
    if (!med) return;

    const newQty = type === 'Stock In' ? med.quantity + quantity : Math.max(0, med.quantity - quantity);
    const status = getMedicineStatus(newQty, med.expiryDate);

    setMedicines((prev) =>
      prev.map((m) => (m.id === medId ? { ...m, quantity: newQty, status } : m))
    );

    const movement: InventoryMovement = {
      id: `MOV-${Date.now()}`,
      medicineId: med.id,
      medicineName: med.name,
      type,
      quantity,
      date: new Date().toISOString().split('T')[0],
      reference,
    };
    setStockMovements((prev) => [movement, ...prev]);
  };

  // Billing & Payments
  const addInvoice = (
    invoice: Omit<Invoice, 'id' | 'date' | 'paymentStatus'>,
    items: { medicineId: string; quantity: number }[]
  ) => {
    const newInvoiceId = `INV-${5600 + invoices.length + 1}`;
    const today = new Date().toISOString().split('T')[0];

    // Deduct stocks and log movements
    items.forEach((item) => {
      const med = medicines.find((m) => m.id === item.medicineId);
      if (med) {
        addStockMovement(item.medicineId, 'Stock Out', item.quantity, `Sale - ${newInvoiceId}`);
      }
    });

    const newInvoice: Invoice = {
      ...invoice,
      id: newInvoiceId,
      date: today,
      paymentStatus: 'Paid',
    };

    setInvoices((prev) => [newInvoice, ...prev]);
  };

  // Prescription Management
  const completePrescription = (id: string) => {
    setPrescriptions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: 'Completed' } : p))
    );
  };

  // Supplier CRUD
  const addSupplier = (supplier: Supplier) => {
    setSuppliers((prev) => [supplier, ...prev]);
  };

  const updateSupplier = (updatedSupplier: Supplier) => {
    setSuppliers((prev) => prev.map((s) => (s.id === updatedSupplier.id ? updatedSupplier : s)));
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  };

  // Purchase Management
  const createPurchaseOrder = (
    supplierName: string,
    items: { medicineId: string; quantity: number; price: number }[]
  ) => {
    const orderId = `PO-${2200 + purchases.length + 1}`;
    const today = new Date().toISOString().split('T')[0];
    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

    const medNames = items
      .map((item) => {
        const med = medicines.find((m) => m.id === item.medicineId);
        return `${med?.name ?? 'Unknown'} (${item.quantity})`;
      })
      .join(', ');

    const newOrder: PurchaseOrder & { medicinesList?: string } = {
      id: orderId,
      supplier: supplierName,
      medicineCount: items.length,
      totalAmount: total,
      orderDate: today,
      deliveryStatus: 'Pending',
      medicinesList: medNames,
    };

    // Store custom purchase details in localStorage or keep in-memory
    const savedOrderDetails = JSON.stringify(items);
    localStorage.setItem(`purchase_details_${orderId}`, savedOrderDetails);

    setPurchases((prev) => [newOrder, ...prev]);

    // Increase totalOrders for supplier
    setSuppliers((prev) =>
      prev.map((s) => (s.name === supplierName ? { ...s, totalOrders: s.totalOrders + 1 } : s))
    );
  };

  const receivePurchaseOrder = (id: string) => {
    const order = purchases.find((p) => p.id === id);
    if (!order || order.deliveryStatus === 'Delivered') return;

    // Retrieve order items from localStorage
    const savedDetails = localStorage.getItem(`purchase_details_${id}`);
    if (savedDetails) {
      try {
        const items = JSON.parse(savedDetails) as { medicineId: string; quantity: number }[];
        items.forEach((item) => {
          addStockMovement(item.medicineId, 'Stock In', item.quantity, `Receipt - ${id}`);
        });
      } catch (e) {
        console.error('Failed to parse purchase order details', e);
      }
    } else {
      // Fallback: If specific item details are not saved, add a generic amount to the supplier's primary medicine
      const med = medicines.find((m) => m.supplier === order.supplier);
      if (med) {
        addStockMovement(med.id, 'Stock In', 50, `Receipt - ${id} (Est.)`);
      }
    }

    setPurchases((prev) =>
      prev.map((p) => (p.id === id ? { ...p, deliveryStatus: 'Delivered' } : p))
    );
  };

  return (
    <PharmacyContext.Provider
      value={{
        medicines,
        invoices,
        prescriptions,
        purchases,
        suppliers,
        stockMovements,
        addMedicine,
        updateMedicine,
        deleteMedicine,
        addStockMovement,
        addInvoice,
        completePrescription,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        createPurchaseOrder,
        receivePurchaseOrder,
      }}
    >
      {children}
    </PharmacyContext.Provider>
  );
};

export const usePharmacy = () => {
  const context = useContext(PharmacyContext);
  if (!context) {
    throw new Error('usePharmacy must be used within a PharmacyProvider');
  }
  return context;
};
