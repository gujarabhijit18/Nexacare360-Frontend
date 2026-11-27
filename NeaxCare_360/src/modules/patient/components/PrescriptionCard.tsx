import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Printer } from 'lucide-react';
import type { Prescription } from '../types';
import { Button } from '@/components/ui/button';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadPrescriptionAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import { patientCard, patientTableWrap } from '../styles';

export function PrescriptionCard({ prescription }: { prescription: Prescription }) {
  const { showToast } = usePatientPortal();
  const [expanded, setExpanded] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const handlePrint = () => {
    window.print();
    showToast('Print dialog opened');
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      await downloadPrescriptionAsset(prescription);
      showToast('Prescription PDF downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download prescription PDF'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className={`${patientCard} overflow-hidden`}>
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono text-neutral-400">{prescription.id}</span>
          <h4 className="font-bold text-neutral-900 mt-1">{prescription.doctor}</h4>
          <p className="text-xs text-neutral-500">{prescription.department} · {prescription.date}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setExpanded(!expanded)}>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {expanded ? 'Collapse' : 'Expand'}
          </Button>
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" disabled={downloading || !prescription.numericId} onClick={handleDownloadPdf}>
            <Download size={12} /> {downloading ? 'Downloading...' : 'PDF'}
          </Button>
          <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={handlePrint}>
            <Printer size={12} /> Print
          </Button>
        </div>
      </div>

      {expanded && (
        <div className={`px-5 pb-5 ${patientTableWrap} border-t border-neutral-100`}>
          <table className="w-full min-w-[720px] table-auto text-xs mt-4">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="py-2 pr-3">Medicine</th>
                <th className="py-2 pr-3">Dosage</th>
                <th className="py-2 pr-2 text-center">M</th>
                <th className="py-2 pr-2 text-center">A</th>
                <th className="py-2 pr-2 text-center">N</th>
                <th className="py-2">Duration</th>
              </tr>
            </thead>
            <tbody>
              {prescription.medicines.map((med, i) => (
                <tr key={i} className="border-b border-neutral-100">
                  <td className="py-2.5 pr-3 font-medium text-neutral-900">{med.medicine}</td>
                  <td className="py-2.5 pr-3 text-neutral-600">{med.dosage}</td>
                  <td className="py-2.5 pr-2 text-center">{med.morning ? '✓' : '—'}</td>
                  <td className="py-2.5 pr-2 text-center">{med.afternoon ? '✓' : '—'}</td>
                  <td className="py-2.5 pr-2 text-center">{med.night ? '✓' : '—'}</td>
                  <td className="py-2.5 text-neutral-600">{med.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
