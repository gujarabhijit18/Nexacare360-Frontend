import type { Medicine } from '../types';

export const pharmacyMedicines: Medicine[] = [
  { id: '1', dbId: 1, name: 'Dolo 650 Tablet', category: 'Analgesic', batchNumber: 'DL650-A21', expiryDate: '2027-02-10', price: 32, quantity: 420, supplier: 'MedPlus Distributors', status: 'In Stock' },
  { id: '2', dbId: 2, name: 'Paracetamol 650mg', category: 'Tablet', batchNumber: 'MED123654', expiryDate: '2028-01-15', price: 60, quantity: 180, supplier: 'Cipla', status: 'In Stock', description: 'Used for fever, headache and body pain relief' },
  { id: '3', dbId: 3, name: 'Pantoprazole 40mg', category: 'Gastro', batchNumber: 'PNT40-C14', expiryDate: '2026-07-03', price: 95, quantity: 60, supplier: 'Cipla Trade Links', status: 'Expiring Soon' },
  { id: '4', dbId: 4, name: 'ORS Sachet', category: 'Hydration', batchNumber: 'ORS-22K', expiryDate: '2026-11-20', price: 20, quantity: 560, supplier: 'Apollo Pharma Hub', status: 'In Stock' },
  { id: '5', dbId: 5, name: 'Insulin Glargine Pen', category: 'Diabetes', batchNumber: 'INSG-L8', expiryDate: '2026-12-30', price: 720, quantity: 38, supplier: 'Lupin Lifecare', status: 'Low Stock' },
  { id: '6', dbId: 6, name: 'Cetirizine 10mg', category: 'Allergy', batchNumber: 'CTZ10-M3', expiryDate: '2027-04-18', price: 48, quantity: 240, supplier: 'MedPlus Distributors', status: 'In Stock' },
  { id: '7', dbId: 7, name: 'Amoxicillin 250mg', category: 'Antibiotic', batchNumber: 'AMX25-R7', expiryDate: '2026-06-08', price: 86, quantity: 0, supplier: 'Sun Pharma Supply', status: 'Out of Stock' },
  { id: '8', dbId: 8, name: 'Paracetamol Syrup', category: 'Pediatric', batchNumber: 'PAR-S11', expiryDate: '2026-06-28', price: 54, quantity: 28, supplier: 'Apollo Pharma Hub', status: 'Expiring Soon' },
  { id: '9', dbId: 9, name: 'Levocetirizine Tablet', category: 'Allergy', batchNumber: 'LVCZ-88', expiryDate: '2027-01-22', price: 72, quantity: 190, supplier: 'Cipla Trade Links', status: 'In Stock' },
  { id: '10', dbId: 10, name: 'Metformin 500mg', category: 'Diabetes', batchNumber: 'MTF-1B4', expiryDate: '2026-08-16', price: 65, quantity: 105, supplier: 'Lupin Lifecare', status: 'Low Stock' },
];
