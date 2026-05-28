import type { Medicine } from '../types';

export const pharmacyMedicines: Medicine[] = [
  { id: 'MED-001', name: 'Dolo 650 Tablet', category: 'Analgesic', batchNumber: 'DL650-A21', expiryDate: '2027-02-10', price: 32, quantity: 420, supplier: 'MedPlus Distributors', status: 'In Stock' },
  { id: 'MED-002', name: 'Azithromycin 500mg', category: 'Antibiotic', batchNumber: 'AZ500-B90', expiryDate: '2026-09-15', price: 118, quantity: 88, supplier: 'Sun Pharma Supply', status: 'Low Stock' },
  { id: 'MED-003', name: 'Pantoprazole 40mg', category: 'Gastro', batchNumber: 'PNT40-C14', expiryDate: '2026-07-03', price: 95, quantity: 60, supplier: 'Cipla Trade Links', status: 'Expiring Soon' },
  { id: 'MED-004', name: 'ORS Sachet', category: 'Hydration', batchNumber: 'ORS-22K', expiryDate: '2026-11-20', price: 20, quantity: 560, supplier: 'Apollo Pharma Hub', status: 'In Stock' },
  { id: 'MED-005', name: 'Insulin Glargine Pen', category: 'Diabetes', batchNumber: 'INSG-L8', expiryDate: '2026-12-30', price: 720, quantity: 38, supplier: 'Lupin Lifecare', status: 'Low Stock' },
  { id: 'MED-006', name: 'Cetirizine 10mg', category: 'Allergy', batchNumber: 'CTZ10-M3', expiryDate: '2027-04-18', price: 48, quantity: 240, supplier: 'MedPlus Distributors', status: 'In Stock' },
  { id: 'MED-007', name: 'Amoxicillin 250mg', category: 'Antibiotic', batchNumber: 'AMX25-R7', expiryDate: '2026-06-08', price: 86, quantity: 0, supplier: 'Sun Pharma Supply', status: 'Out of Stock' },
  { id: 'MED-008', name: 'Paracetamol Syrup', category: 'Pediatric', batchNumber: 'PAR-S11', expiryDate: '2026-06-28', price: 54, quantity: 28, supplier: 'Apollo Pharma Hub', status: 'Expiring Soon' },
  { id: 'MED-009', name: 'Levocetirizine Tablet', category: 'Allergy', batchNumber: 'LVCZ-88', expiryDate: '2027-01-22', price: 72, quantity: 190, supplier: 'Cipla Trade Links', status: 'In Stock' },
  { id: 'MED-010', name: 'Metformin 500mg', category: 'Diabetes', batchNumber: 'MTF-1B4', expiryDate: '2026-08-16', price: 65, quantity: 105, supplier: 'Lupin Lifecare', status: 'Low Stock' },
];
