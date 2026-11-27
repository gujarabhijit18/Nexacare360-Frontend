import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Printer, Pill, Calendar, Clock, Stethoscope } from 'lucide-react';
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
    <div className={`${patientCard} overflow-hidden shadow-xs border-slate-200/80`}>
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-50/60 via-white to-white">
        <div className="flex items-start gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 shadow-xs">
            <Pill size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                Rx #{prescription.id}
              </span>
              <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                {prescription.medicines.length} Medication{prescription.medicines.length === 1 ? '' : 's'}
              </span>
            </div>
            <h4 className="font-extrabold text-slate-900 text-base mt-1">{prescription.doctor}</h4>
            <p className="text-xs text-slate-500 font-medium flex items-center gap-2 mt-0.5">
              <span>{prescription.department}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Calendar size={12} className="text-slate-400" />
                {prescription.date}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <ChevronUp size={13} className="mr-1" /> : <ChevronDown size={13} className="mr-1" />}
            {expanded ? 'Hide Details' : 'View Medications'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs rounded-xl"
            disabled={downloading || !prescription.numericId}
            onClick={handleDownloadPdf}
          >
            <Download size={13} className="mr-1" />
            {downloading ? 'Downloading...' : 'PDF'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl hidden sm:inline-flex"
            onClick={handlePrint}
          >
            <Printer size={13} className="mr-1" /> Print
          </Button>
        </div>
      </div>

      {expanded && (
        <div className={`px-5 pb-5 ${patientTableWrap} border-t border-slate-100 bg-white`}>
          <table className="w-full min-w-[680px] table-auto text-xs mt-3">
            <thead>
              <tr className="border-b border-slate-100 text-left text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2.5 pr-4">Medication & Strength</th>
                <th className="py-2.5 pr-4">Dosage / Instructions</th>
                <th className="py-2.5 pr-3 text-center">Morning</th>
                <th className="py-2.5 pr-3 text-center">Afternoon</th>
                <th className="py-2.5 pr-3 text-center">Night</th>
                <th className="py-2.5">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prescription.medicines.map((med, i) => (
                <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 pr-4 font-bold text-slate-900 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-indigo-500" />
                    {med.medicine}
                  </td>
                  <td className="py-3 pr-4 text-slate-600 font-medium">{med.dosage}</td>
                  <td className="py-3 pr-3 text-center">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${
                        med.morning
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-50 text-slate-300'
                      }`}
                    >
                      {med.morning ? '✓' : '—'}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-center">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${
                        med.afternoon
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-50 text-slate-300'
                      }`}
                    >
                      {med.afternoon ? '✓' : '—'}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-center">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${
                        med.night
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-50 text-slate-300'
                      }`}
                    >
                      {med.night ? '✓' : '—'}
                    </span>
                  </td>
                  <td className="py-3 font-semibold text-slate-800">
                    <span className="bg-slate-100 px-2.5 py-1 rounded-md text-[11px]">
                      {med.duration}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
