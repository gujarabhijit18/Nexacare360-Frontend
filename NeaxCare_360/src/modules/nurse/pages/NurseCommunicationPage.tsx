import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, AlertTriangle, Loader2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import {
  listPatientsApi,
  createPatientUpdateApi,
  getPatientUpdatesApi,
  createEmergencyAlertApi,
  parseNurseId,
} from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


import { useNurseTranslation } from '../i18n';

export function NurseCommunicationPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    triggerEmergencyAlert: localEmergencyAlert,
  } = useApp();

  const { toast } = useToast();

  const nurseId = parseNurseId(
    currentNurseId ||
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.nurse_id ||
    currentUser?.dbId ||
    currentUser?.id
  );

  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [patientUpdates, setPatientUpdates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Forms
  const [newMessage, setNewMessage] = useState('');
  const [updateText, setUpdateText] = useState('');
  const [severity, setSeverity] = useState('Medium');
  const [isSendingUpdate, setIsSendingUpdate] = useState(false);
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // Load live patients from backend
  useEffect(() => {
    let isMounted = true;
    async function loadPatients() {
      try {
        const res = await listPatientsApi({ page: 1, size: 100 });
        const dataObj: any = (res as any)?.data ?? res;
        const items: any[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted && items.length > 0) {
          const mapped = items.map((p: any) => ({
            id: String(p.id),
            dbId: p.id,
            name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${p.id}`,
            room: p.room || p.ward || 'Ward-A',
          }));
          setPatients(mapped);
          setSelectedPatient(mapped[0]?.id || '');
        }
      } catch (err) {
        console.warn('Failed to load patients for communication:', err);
      }
    }
    loadPatients();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch live updates from backend
  const fetchData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      // Fetch live patient updates if selected
      if (selectedPatient) {
        const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
        try {
          const resUp = await getPatientUpdatesApi(cleanId);
          const rawUp: any = (resUp as any)?.data ?? resUp;
          const upItems: any[] = Array.isArray(rawUp?.items)
            ? rawUp.items
            : Array.isArray(rawUp)
            ? rawUp
            : [];
          setPatientUpdates(upItems);
        } catch (err) {
          console.warn('Patient updates API note:', err);
          setPatientUpdates([]);
        }
      }

      if (isManual) toast.success('Communication data refreshed from server');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedPatient, toast]);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  // Send message / direct chat update
  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;

    try {
      await createPatientUpdateApi({
        patient_id: cleanId,
        update_type: 'Doctor Communication',
        message: newMessage.trim(),
        severity: 'Normal',
      });
      toast.success('Message sent to physician team!');
      setNewMessage('');
      fetchData(false);
    } catch (err: any) {
      toast.error('Failed to send message to backend.');
    }
  };

  // Submit Patient Status Update via POST /api/v1/nurse/patient-updates
  const handleSendPatientUpdate = async () => {
    if (!updateText.trim()) {
      toast.error('Please enter update text');
      return;
    }
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
    setIsSendingUpdate(true);
    try {
      await createPatientUpdateApi({
        patient_id: cleanId,
        update_type: 'Status Update',
        message: updateText.trim(),
        severity,
      });
      toast.success('Patient status update recorded on backend!');
      setUpdateText('');
      fetchData(false);
    } catch (err: any) {
      console.error('Failed to create patient update:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to submit patient update');
    } finally {
      setIsSendingUpdate(false);
    }
  };

  // Trigger Emergency Alert via POST /api/v1/nurse/emergency-alert
  const handleEmergencyAlert = async () => {
    const cleanId = Number(String(selectedPatient).replace(/\D/g, '')) || 1;
    setIsSendingAlert(true);
    try {
      await createEmergencyAlertApi({
        patient_id: cleanId,
        emergency_type: 'Code Blue',
        message: `Code Blue Emergency Alert triggered by ${currentUser?.name || 'Nurse'} for Patient #${cleanId}`,
      });
      localEmergencyAlert(`Code Blue — Nurse Emergency Alert (Patient #${cleanId})`);
      toast.success('Code Blue Emergency Alert transmitted to hospital rapid response!');
    } catch (err: any) {
      console.error('Failed to trigger emergency alert:', err);
      localEmergencyAlert('Code Blue — Nurse Emergency Alert');
      toast.info('Emergency alert sent locally.');
    } finally {
      setIsSendingAlert(false);
    }
  };

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title={nt.communication.pageTitle}
        subtitle={nt.communication.pageSubtitle}
        action={
          <RefreshButton
            onClick={() => fetchData(true)}
            loading={refreshing || loading}
          />
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Doctor Chat / Physician Communication */}
        <GlassCard>
          <h4 className="font-bold text-sm text-white mb-4 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <MessageSquare size={16} /> {nt.communication.physicianComm}
            </span>
            <span className="text-xs text-neutral-400 font-mono">
              Nurse ID: #{nurseId}
            </span>
          </h4>

          <div className="h-64 overflow-y-auto space-y-3 mb-4 pr-2">
            {patientUpdates.length > 0 ? (
              patientUpdates.map((u, idx) => (
                <div key={u.id || idx} className="flex justify-start">
                  <div className="max-w-[85%] p-3 rounded-xl text-xs bg-white/5 border border-white/10 text-neutral-300">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-semibold text-[10px] text-cyan-400">
                        {u.update_type || 'Update'} • Patient #{u.patient_id}
                      </p>
                      <span className="text-[9px] text-neutral-500">
                        {u.created_at ? new Date(u.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}
                      </span>
                    </div>
                    <p>{u.message}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-neutral-500 text-xs">
                <MessageSquare size={32} className="mb-2 opacity-30" />
                <p>No physician communications or status updates logged for this patient yet on the server.</p>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Input
              placeholder={nt.communication.sendMsgPlaceholder}
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
            />
            <Button onClick={handleSendMessage}>
              <Send size={16} />
            </Button>
          </div>
        </GlassCard>

        {/* Patient Update & Emergency Actions */}
        <div className="space-y-6">
          {/* Send Patient Update */}
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">{nt.communication.recordClinicalUpdate}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
              <select
                className="w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-xs text-white"
                value={selectedPatient}
                onChange={e => setSelectedPatient(e.target.value)}
              >
                {patients.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Patient #{p.dbId || p.id}) — {p.room}
                  </option>
                ))}
              </select>
              <select
                className="w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-xs text-white"
                value={severity}
                onChange={e => setSeverity(e.target.value)}
              >
                <option value="Low">Severity: Low</option>
                <option value="Medium">Severity: Medium</option>
                <option value="High">Severity: High</option>
                <option value="Critical">Severity: Critical</option>
              </select>
            </div>
            <Input
              placeholder={nt.communication.updatePlaceholder}
              value={updateText}
              onChange={e => setUpdateText(e.target.value)}
              className="mb-3"
            />
            <Button
              className="w-full flex items-center justify-center gap-2"
              onClick={handleSendPatientUpdate}
              disabled={isSendingUpdate || !updateText.trim()}
            >
              {isSendingUpdate && <Loader2 size={14} className="animate-spin" />}
              {nt.communication.btnSendUpdate}
            </Button>
          </GlassCard>

          {/* Emergency Alert */}
          <GlassCard>
            <Button
              variant="destructive"
              className="w-full flex items-center justify-center gap-2"
              onClick={handleEmergencyAlert}
              disabled={isSendingAlert}
            >
              {isSendingAlert ? <Loader2 size={16} className="animate-spin" /> : <AlertTriangle size={16} />}
              {nt.communication.btnTriggerCodeBlue}
            </Button>
          </GlassCard>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
