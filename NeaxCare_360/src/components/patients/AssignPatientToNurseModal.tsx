import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  UserCheck,
  User,
  HeartHandshake,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Stethoscope,
  ClipboardList,
} from 'lucide-react';
import {
  listNursesApi,
  assignPatientToNurseApi,
  getApiErrorMessage,
  clearApiCache,
  type Patient as PatientApi,
} from '@/api/api';
import { useApp } from '@/context/AppContext';
import { toast } from '@/hooks/useToast';

export interface AssignPatientToNurseModalProps {
  open: boolean;
  onClose: () => void;
  preSelectedPatientId?: number | null;
  preSelectedNurseId?: number | null;
  patients?: PatientApi[];
  onSuccess?: () => void;
}

export function AssignPatientToNurseModal({
  open,
  onClose,
  preSelectedPatientId,
  preSelectedNurseId,
  patients = [],
  onSuccess,
}: AssignPatientToNurseModalProps) {
  const { currentUser, activeRole } = useApp();

  const [nurses, setNurses] = useState<any[]>([]);
  const [loadingNurses, setLoadingNurses] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedNurseIds, setSelectedNurseIds] = useState<string[]>([]);
  const [patientStatus, setPatientStatus] = useState<string>('Stable');
  const [notes, setNotes] = useState<string>('Assigned for routine clinical care & vitals monitoring');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  // Fetch nurses list on modal open
  useEffect(() => {
    if (!open) return;

    setError(null);
    let isMounted = true;
    setLoadingNurses(true);

    async function fetchNurses() {
      try {
        const res: any = await listNursesApi({ page: 1, size: 100 });
        const dataObj = res?.data ?? res;
        const items = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted) {
          setNurses(items);

          const preselected = preSelectedNurseId != null ? String(preSelectedNurseId) : '';
          if (preselected && items.some((n: any) => String(n.id) === preselected)) {
            setSelectedNurseIds([preselected]);
            return;
          }

          // Auto-select current nurse if logged in as nurse
          const currentNurseIdCandidate =
            (currentUser as any)?.nurseId ||
            (currentUser as any)?.nurse_id ||
            (currentUser as any)?.id ||
            (currentUser as any)?.dbId ||
            localStorage.getItem('active_nurse_id');

          if (currentNurseIdCandidate && items.some((n: any) => String(n.id) === String(currentNurseIdCandidate))) {
            const matchedId = String(currentNurseIdCandidate);
            setSelectedNurseIds((prev) => (prev.length > 0 ? prev : [matchedId]));
          } else if (items.length > 0) {
            const firstId = String(items[0].id);
            setSelectedNurseIds((prev) => (prev.length > 0 ? prev : [firstId]));
          }
        }
      } catch (err) {
        console.warn('Failed to load nurses:', err);
        if (isMounted) {
          setError(getApiErrorMessage(err));
        }
      } finally {
        if (isMounted) {
          setLoadingNurses(false);
        }
      }
    }

    fetchNurses();

    return () => {
      isMounted = false;
    };
  }, [open, currentUser, preSelectedNurseId]);

  // Sync pre-selected patient
  useEffect(() => {
    if (preSelectedPatientId) {
      setSelectedPatientId(String(preSelectedPatientId));
    } else if (patients.length > 0 && !selectedPatientId) {
      setSelectedPatientId(String(patients[0].id));
    }
  }, [preSelectedPatientId, patients, open]);

  // Selected patient details
  const currentPatient = patients.find((p) => String(p.id) === String(selectedPatientId));

  // Filtered patients for dropdown/search
  const filteredPatients = patients.filter((p) => {
    if (!patientSearch.trim()) return true;
    const q = patientSearch.toLowerCase();
    const name = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase();
    const code = String(p.patient_code || p.id || '').toLowerCase();
    const phone = String(p.phone || '').toLowerCase();
    return name.includes(q) || code.includes(q) || phone.includes(q);
  });

  const toggleNurseSelection = (nurseIdStr: string) => {
    setSelectedNurseIds((prev) =>
      prev.includes(nurseIdStr)
        ? prev.filter((id) => id !== nurseIdStr)
        : [...prev, nurseIdStr]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) {
      setError('Please select a patient to assign.');
      return;
    }
    if (selectedNurseIds.length === 0) {
      setError('Please select at least one nurse for assignment.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const pId = parseInt(String(selectedPatientId).replace(/\D/g, ''), 10);
      const uniqueNurseIds = Array.from(
        new Set(
          selectedNurseIds
            .map((id) => parseInt(String(id).replace(/\D/g, ''), 10))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      );

      const results = await Promise.allSettled(
        uniqueNurseIds.map((nId) =>
          assignPatientToNurseApi(nId, {
            patient_id: pId,
            patient_status: patientStatus,
            notes: notes.trim() || undefined,
          })
        )
      );

      const succeededIds: number[] = [];
      const failedReasons: any[] = [];
      results.forEach((r, idx) => {
        if (r.status === 'fulfilled') {
          succeededIds.push(uniqueNurseIds[idx]);
        } else {
          failedReasons.push(r.reason);
        }
      });

      if (succeededIds.length === 0) {
        setError(getApiErrorMessage(failedReasons[0]));
        return;
      }

      clearApiCache('/nurses');
      clearApiCache('/patients');

      const patName = currentPatient ? `${currentPatient.first_name || ''} ${currentPatient.last_name || ''}`.trim() : `Patient #${pId}`;
      const assignedNurseNames = succeededIds.map((nId) => {
        const nurseObj = nurses.find((n) => String(n.id) === String(nId));
        return nurseObj?.name || nurseObj?.full_name || `Nurse #${nId}`;
      });

      toast.success(
        succeededIds.length === 1
          ? `Successfully assigned ${patName} to ${assignedNurseNames[0]}`
          : `Successfully assigned ${patName} to ${succeededIds.length} nurses (${assignedNurseNames.join(', ')})`
      );
      if (failedReasons.length > 0) {
        toast.warning(`${failedReasons.length} nurse assignment(s) could not be completed.`);
      }
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="w-[min(100%,32rem)] max-w-[calc(100vw-2rem)] sm:max-w-lg p-0 bg-white border border-neutral-200 text-neutral-900 shadow-2xl rounded-2xl overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 bg-gradient-to-r from-purple-50 to-indigo-50 border-b border-purple-100/80">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-purple-600 flex items-center justify-center text-white shadow-md shadow-purple-500/20">
              <UserCheck size={20} />
            </div>
            <div>
              <DialogTitle className="text-base sm:text-lg font-bold text-neutral-900">
                Assign Patient to Nurse
              </DialogTitle>
              <p className="text-xs text-neutral-500 mt-0.5">
                Link clinical patient profile to an active nurse for care & vitals telemetry
              </p>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{error}</div>
            </div>
          )}

          {/* Patient Selection */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-neutral-700 flex items-center justify-between">
              <span>Select Patient *</span>
              {currentPatient && (
                <span className="text-[11px] font-normal text-purple-600">
                  ID #{currentPatient.id} · {currentPatient.gender || 'Patient'}
                </span>
              )}
            </Label>

            {patients.length > 10 && (
              <div className="relative mb-2">
                <Input
                  type="text"
                  placeholder="Quick search patient by name or ID..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="h-8 text-xs pr-8 border-neutral-200 rounded-lg"
                />
              </div>
            )}

            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 cursor-pointer"
            >
              <option value="">-- Choose a patient --</option>
              {filteredPatients.map((p) => {
                const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || `Patient #${p.id}`;
                const bed = typeof p.bed_allocation === 'object' && p.bed_allocation?.bed_name ? ` · Bed ${p.bed_allocation.bed_name}` : '';
                return (
                  <option key={p.id} value={p.id}>
                    {fullName} (ID #{p.id}){bed}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Nurse Selection (supports assigning one patient to multiple nurses) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-neutral-700 flex items-center justify-between">
              <span>Select Assigned Nurses *</span>
              {loadingNurses ? (
                <span className="text-[11px] font-normal text-purple-600 flex items-center gap-1">
                  <Loader2 size={11} className="animate-spin" /> Loading nurses...
                </span>
              ) : (
                <span className="text-[11px] font-medium text-purple-600">
                  {selectedNurseIds.length} selected
                </span>
              )}
            </Label>
            <p className="text-[11px] text-neutral-500">
              One patient can be assigned to multiple nurses.
            </p>

            <div className="max-h-40 overflow-y-auto rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-100">
              {nurses.length === 0 ? (
                <div className="p-3 text-[11px] text-neutral-400 text-center">
                  {loadingNurses ? 'Loading nurses...' : 'No nurses available'}
                </div>
              ) : (
                nurses.map((n) => {
                  const idStr = String(n.id);
                  const checked = selectedNurseIds.includes(idStr);
                  const nName = n.name || n.full_name || `Nurse #${n.id}`;
                  const nCode = n.nurse_code ? ` [${n.nurse_code}]` : '';
                  const nDept = n.department_name ? ` · ${n.department_name}` : '';
                  return (
                    <label
                      key={idStr}
                      className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-purple-50/70 text-purple-950 font-semibold' : 'text-neutral-800 hover:bg-neutral-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={loadingNurses}
                        onChange={() => toggleNurseSelection(idStr)}
                        className="h-3.5 w-3.5 rounded border-neutral-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                      />
                      <span className="truncate">
                        {nName}{nCode}{nDept} (ID #{n.id})
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          {/* Patient Clinical Status */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-neutral-700">Patient Care Status</Label>
            <select
              value={patientStatus}
              onChange={(e) => setPatientStatus(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-neutral-200 bg-white text-xs font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 cursor-pointer"
            >
              <option value="Stable">Stable</option>
              <option value="Active">Active</option>
              <option value="Admitted">Admitted</option>
              <option value="Observation">Observation</option>
              <option value="Critical">Critical</option>
              <option value="Post-Op">Post-Op</option>
            </select>
          </div>

          {/* Assignment Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-neutral-700">Clinical Handover / Assignment Notes</Label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Assigned for medication administration & continuous vitals monitoring"
              className="w-full p-3 rounded-xl border border-neutral-200 bg-white text-xs text-neutral-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 resize-none"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t border-neutral-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 border-neutral-200 text-neutral-600 text-xs font-semibold rounded-xl w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || !selectedPatientId || selectedNurseIds.length === 0}
              className="h-9 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 rounded-xl shadow-sm w-full sm:w-auto flex items-center justify-center gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Assigning...</span>
                </>
              ) : (
                <>
                  <UserCheck size={14} />
                  <span>Assign Patient</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
