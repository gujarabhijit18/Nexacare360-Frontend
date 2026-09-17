import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  LogOut,
  Pill,
  Receipt,
  CreditCard,
  UserCheck,
  BadgeCheck,
  RefreshCw,
  Search,
  Plus,
  Eye,
  Loader2,
  ChevronDown,
  Info,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  ChevronRight,
  Check,
  AlertTriangle,
  Printer,
  Download,
  CheckCheck,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/PageHeader';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { StatCard } from '@/components/cards/StatCard';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  getActiveDischargesApi,
  getFinalBillsApi,
  getDischargeByIdApi,
  getClearanceStatusApi,
  clearPharmacyApi,
  getFinalBillApi,
  generateFinalBillApi,
  clearBillingApi,
  clearPaymentApi,
  approveDischargeiApi,
  getGatePassApi,
  downloadGatePassApi,
  initiateDischargeApi,
} from '@/api/discharge.api';
import {
  listPatientsApi,
  listFloorsApi,
  listDoctorsApi,
  getPatientAppointmentsApi,
  getPatientByIdApi,
  getAppointmentByIdApi,
  releaseBedApi,
  getDoctorByIdApi,
  getApiErrorMessage,
} from '@/api/api';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  ActiveDischarge,
  ClearanceStatus,
  FinalBill,
  FinalBillListItem,
  FinalBillListResponse,
  GatePass,
  InitiateDischargePayload,
  ProcedureCharge,
} from '@/types/discharge';
import { DialogDescription } from '@radix-ui/react-dialog';

// Utility functions
const formatDateTime = (isoString: string | null | undefined): string => {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
};

const formatCurrency = (amount: number | undefined | null): string => {
  if (amount === null || amount === undefined) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatDate = (isoString: string | null | undefined): string => {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
    }).format(date);
  } catch {
    return isoString;
  }
};

const cleanDisplayValue = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  const s = String(value).trim();
  if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return '';
  return s;
};

const formatPersonName = (person: Record<string, unknown> | null | undefined): string => {
  if (!person) return '';
  const direct = cleanDisplayValue(person.name) || cleanDisplayValue(person.full_name);
  if (direct) return direct;
  const combined = `${person.first_name || ''} ${person.last_name || ''}`.trim();
  if (combined) return combined;
  return cleanDisplayValue(person.patient_code);
};

const formatConditionLabel = (value: string | null | undefined): string => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
};

const joinDisplayParts = (...parts: unknown[]): string =>
  parts.map(cleanDisplayValue).filter(Boolean).join(' · ');

const isValidNumericId = (value: unknown): boolean => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
};

const extractBedLineFromRecord = (record: Record<string, unknown> | null | undefined): string => {
  if (!record) return '';
  const nested = record.bed_allocation ?? record.bed_details ?? record.bed;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    const bed = nested as Record<string, unknown>;
    const roomPart =
      cleanDisplayValue(bed.room_name) ||
      (isValidNumericId(bed.room_number) ? `Room ${bed.room_number}` : cleanDisplayValue(bed.room));
    const fromNested = joinDisplayParts(
      bed.floor_name ?? bed.floor,
      roomPart,
      bed.bed_name ?? bed.name ?? bed.bed_number ?? bed.number,
      bed.type ?? bed.bed_type,
    );
    if (fromNested) return fromNested;
  }
  const roomPart =
    cleanDisplayValue(record.room_name) ||
    (isValidNumericId(record.room_number) ? `Room ${record.room_number}` : cleanDisplayValue(record.room));
  return joinDisplayParts(record.floor_name, roomPart, record.bed_name, record.bed_number, record.bed_type);
};

const buildBedLineFromContext = (
  ctx: { floor?: Record<string, unknown>; room?: Record<string, unknown>; bed?: Record<string, unknown> },
  bedIdFallback?: number,
): string => {
  if (!ctx.bed) return '';
  const floorLabel = ctx.floor
    ? joinDisplayParts(
        isValidNumericId(ctx.floor.number) ? `Floor ${ctx.floor.number}` : '',
        ctx.floor.name,
      )
    : '';
  const roomLabel = ctx.room
    ? joinDisplayParts(
        isValidNumericId(ctx.room.number) ? `Room ${ctx.room.number}` : '',
        ctx.room.name,
      )
    : '';
  const bed = ctx.bed;
  const bedIdNum = Number(bed.id);
  const bedLabel =
    cleanDisplayValue(bed.name) ||
    cleanDisplayValue(bed.bed_number) ||
    cleanDisplayValue(bed.number) ||
    (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : isValidNumericId(bedIdFallback) ? `Bed ${bedIdFallback}` : '');
  return joinDisplayParts(floorLabel, roomLabel, bedLabel, bed.type ?? bed.bed_type);
};

const DISCHARGE_TABLE_CELL = 'px-3 py-3 align-top whitespace-nowrap';
const DISCHARGE_TEXT_CELL = 'text-xs font-semibold text-neutral-900';
const FINAL_BILL_SR_CELL = 'px-2 py-3 align-top text-center w-10 min-w-[2.5rem]';
const FINAL_BILL_PATIENT_CELL = 'px-2 py-3 align-top whitespace-nowrap';
const FINAL_BILL_GROSS_CELL = 'px-2 py-3 align-top text-right whitespace-nowrap';

const formatDoctorDisplayName = (raw: string): string => {
  const name = cleanDisplayValue(raw);
  if (!name) return '—';
  if (/^dr\.?\s/i.test(name)) return name;
  return `Dr. ${name}`;
};

const parseFinalBillsList = (data: unknown): FinalBillListItem[] => {
  if (Array.isArray(data)) return data as FinalBillListItem[];
  if (data && typeof data === 'object' && Array.isArray((data as FinalBillListResponse).items)) {
    return (data as FinalBillListResponse).items;
  }
  return [];
};

const buildFinalBillsParams = (query: { patient_id: string; status: string }) => {
  const params: { skip: number; limit: number; patient_id?: number; status?: string } = {
    skip: 0,
    limit: 50,
  };
  const patientIdNum = Number(query.patient_id.trim());
  if (query.patient_id.trim() && Number.isFinite(patientIdNum) && patientIdNum > 0) {
    params.patient_id = patientIdNum;
  }
  if (query.status !== 'all') {
    params.status = query.status;
  }
  return params;
};

const mergeFinalBillPatientCatalog = (
  bills: FinalBillListItem[],
  prev: Record<string, string>,
): Record<string, string> => {
  const next = { ...prev };
  for (const bill of bills) {
    if (!isValidNumericId(bill.patient_id)) continue;
    const key = String(bill.patient_id);
    const name = cleanDisplayValue(bill.patient_name);
    if (name) next[key] = name;
  }
  return next;
};

const unwrapClearanceStatusFromApi = (payload: unknown): ClearanceStatus | null => {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const data = (root.data ?? root) as Record<string, unknown>;
  if (typeof data.pharmacy_cleared === 'boolean' || typeof data.billing_cleared === 'boolean') {
    return data as unknown as ClearanceStatus;
  }
  return null;
};

const unwrapActiveDischargeFromApi = (payload: unknown): ActiveDischarge | null => {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  if (root.data && typeof root.data === 'object') {
    const nested = root.data as ActiveDischarge;
    if (isValidNumericId(nested.id)) return nested;
  }
  const direct = payload as ActiveDischarge;
  if (isValidNumericId(direct.id)) return direct;
  return null;
};

const mapDischargeToClearanceStatus = (discharge: ActiveDischarge): ClearanceStatus => ({
  pharmacy_cleared: Boolean(discharge.pharmacy_cleared),
  pharmacy_cleared_at: discharge.pharmacy_cleared_at,
  billing_cleared: Boolean(discharge.billing_cleared),
  billing_cleared_at: discharge.billing_cleared_at,
  billing_id: discharge.billing_id,
  final_bill_id: discharge.final_bill_id,
  payment_cleared: Boolean(discharge.payment_cleared),
  payment_cleared_at: discharge.payment_cleared_at,
  doctor_approved: Boolean(discharge.doctor_approved),
  doctor_approved_at: discharge.doctor_approved_at,
  ready_for_discharge:
    Boolean(discharge.doctor_approved) ||
    Boolean(discharge.gate_pass_number) ||
    String(discharge.discharge_status || '').toLowerCase().includes('discharge'),
  discharge_status: discharge.discharge_status,
});

type DischargeNextAction =
  | 'clear_pharmacy'
  | 'generate_final_bill'
  | 'clear_billing'
  | 'clear_payment'
  | 'approve_discharge'
  | 'download_gate_pass'
  | 'complete';

type WorkflowStepId = 'pharmacy' | 'billing' | 'payment' | 'doctor' | 'gate';

type BillingSubStep = 'generate_bill' | 'clear_billing' | 'done';

const resolveDischargeNextAction = (
  clearance: ClearanceStatus,
  finalBill: FinalBill | null,
): DischargeNextAction => {
  if (!clearance.pharmacy_cleared) return 'clear_pharmacy';
  if (!clearance.billing_cleared) {
    return finalBill ? 'clear_billing' : 'generate_final_bill';
  }
  if (!clearance.payment_cleared) return 'clear_payment';
  if (!clearance.doctor_approved) return 'approve_discharge';
  return 'download_gate_pass';
};

const resolveBillingSubStep = (
  clearance: ClearanceStatus,
  finalBill: FinalBill | null,
): BillingSubStep => {
  if (clearance.billing_cleared) return 'done';
  if (!finalBill) return 'generate_bill';
  return 'clear_billing';
};

const nextActionLabel = (action: DischargeNextAction): string => {
  switch (action) {
    case 'clear_pharmacy':
      return 'Clear Pharmacy';
    case 'generate_final_bill':
      return 'Generate Final Bill';
    case 'clear_billing':
      return 'Clear Billing';
    case 'clear_payment':
      return 'Clear Payment';
    case 'approve_discharge':
      return 'Approve Discharge';
    case 'download_gate_pass':
      return 'Download Gate Pass';
    case 'complete':
      return 'Done';
  }
};

const nextActionToStepId = (action: DischargeNextAction): WorkflowStepId | null => {
  switch (action) {
    case 'clear_pharmacy':
      return 'pharmacy';
    case 'generate_final_bill':
    case 'clear_billing':
      return 'billing';
    case 'clear_payment':
      return 'payment';
    case 'approve_discharge':
      return 'doctor';
    case 'download_gate_pass':
    case 'complete':
      return 'gate';
    default:
      return null;
  }
};

const nextActionStatusHint = (action: DischargeNextAction): string => {
  switch (action) {
    case 'clear_pharmacy':
      return 'Next: Clear pharmacy (verify returned/unbilled medications).';
    case 'generate_final_bill':
      return 'Next: Generate final bill (required before billing clearance).';
    case 'clear_billing':
      return 'Next: Verify final bill and clear billing.';
    case 'clear_payment':
      return 'Next: Record payment and clear payment.';
    case 'approve_discharge':
      return 'Next: Doctor final approval to generate gate pass.';
    case 'download_gate_pass':
      return 'Ready for discharge! Download the gate pass below.';
    case 'complete':
      return 'Discharge process complete.';
  }
};

const formatBillStatusLabel = (status: string | null | undefined): string => {
  const raw = cleanDisplayValue(status);
  if (!raw) return '—';
  return raw
    .replace(/_/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

const FinalBillDetailView = ({
  bill,
  patientLabel,
}: {
  bill: FinalBill;
  patientLabel?: string;
}) => {
  const { t } = useTranslation();
  const discount = bill.discount_amount ?? bill.discount ?? 0;
  const chargeLines: { label: string; amount: number }[] = [];
  const pushCharge = (label: string, value: number | undefined) => {
    if (value != null && value !== 0) chargeLines.push({ label, amount: value });
  };
  pushCharge(t('dischargeClearancesPage.finalBill.charges.bed', 'Bed charges'), bill.bed_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.doctor', 'Doctor charges'), bill.doctor_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.procedure', 'Procedure charges'), bill.procedure_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.radiology', 'Radiology charges'), bill.radiology_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.pharmacy', 'Pharmacy charges'), bill.pharmacy_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.lab', 'Lab charges'), bill.lab_charges);
  pushCharge(t('dischargeClearancesPage.finalBill.charges.priorOpd', 'Prior OPD charges'), bill.prior_opd_charges);

  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <p className="text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.billNumber', 'Bill number')}</p>
          <p className="font-mono font-semibold text-neutral-900">{bill.bill_number}</p>
        </div>
        <div>
          <p className="text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.status', 'Status')}</p>
          <span
            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${finalBillStatusClass(bill.status)}`}
          >
            {formatBillStatusLabel(bill.status)}
          </span>
        </div>
        {patientLabel && (
          <div className="col-span-2">
            <p className="text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.patient', 'Patient')}</p>
            <p className="font-medium text-neutral-900">{patientLabel}</p>
          </div>
        )}
        <div>
          <p className="text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.created', 'Created')}</p>
          <p className="text-neutral-900">{formatDateTime(bill.created_at)}</p>
        </div>
        {bill.payment_status && (
          <div>
            <p className="text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.paymentStatus', 'Payment status')}</p>
            <p className="text-neutral-900">{formatBillStatusLabel(bill.payment_status)}</p>
          </div>
        )}
      </div>

      {(chargeLines.length > 0 || (bill.items && bill.items.length > 0)) && (
        <div className="border border-neutral-200 rounded-lg overflow-hidden">
          <div className="bg-neutral-50 px-3 py-2 text-xs font-bold text-neutral-600 uppercase tracking-wide">
            {t('dischargeClearancesPage.finalBill.chargeBreakdown', 'Charge breakdown')}
          </div>
          <ul className="divide-y divide-neutral-100">
            {chargeLines.map((line) => (
              <li key={line.label} className="flex justify-between px-3 py-2">
                <span className="text-neutral-600">{line.label}</span>
                <span className="font-medium tabular-nums text-neutral-900">
                  {formatCurrency(line.amount)}
                </span>
              </li>
            ))}
            {bill.items?.map((item, i) => (
              <li key={`item-${i}`} className="flex justify-between px-3 py-2">
                <span className="text-neutral-600">{item.description || t('dischargeClearancesPage.finalBill.item', 'Item')}</span>
                <span className="font-medium tabular-nums text-neutral-900">
                  {formatCurrency(item.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-neutral-50 rounded-lg p-3 space-y-2 border border-neutral-100">
        <div className="flex justify-between">
          <span className="text-neutral-600">{t('dischargeClearancesPage.finalBill.grossTotal', 'Gross total')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(bill.gross_total)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">{t('dischargeClearancesPage.finalBill.discount', 'Discount')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(discount)}</span>
        </div>
        {bill.discount_reason && (
          <p className="text-xs text-neutral-500">{t('dischargeClearancesPage.finalBill.reason', 'Reason:')} {bill.discount_reason}</p>
        )}
        {(bill.tax_amount != null || bill.tax != null) && (
          <div className="flex justify-between">
            <span className="text-neutral-600">
              {t('dischargeClearancesPage.finalBill.tax', 'Tax')}{bill.tax_rate != null ? ` (${bill.tax_rate}%)` : ''}
            </span>
            <span className="font-medium tabular-nums">
              {formatCurrency(bill.tax_amount ?? bill.tax ?? 0)}
            </span>
          </div>
        )}
        <div className="flex justify-between border-t border-neutral-200 pt-2">
          <span className="font-semibold text-neutral-900">{t('dischargeClearancesPage.finalBill.netTotal', 'Net total')}</span>
          <span className="font-bold tabular-nums text-neutral-900">
            {formatCurrency(bill.net_total)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">{t('dischargeClearancesPage.finalBill.advanceAdjusted', 'Advance adjusted')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(bill.advance_adjusted)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600">{t('dischargeClearancesPage.finalBill.balance', 'Balance')}</span>
          <span
            className={`font-bold tabular-nums ${bill.balance_amount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}
          >
            {formatCurrency(bill.balance_amount)}
          </span>
        </div>
        {(bill.refund_amount ?? 0) > 0 && (
          <div className="flex justify-between">
            <span className="text-neutral-600">{t('dischargeClearancesPage.finalBill.refund', 'Refund')}</span>
            <span className="font-medium tabular-nums">{formatCurrency(bill.refund_amount)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const finalBillStatusClass = (status: string | null | undefined): string => {
  const key = String(status || '').toLowerCase();
  if (key.includes('paid') || key.includes('complete') || key.includes('settled')) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (key.includes('pending') || key.includes('due') || key.includes('partial')) {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  if (key.includes('cancel') || key.includes('fail') || key.includes('void')) {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  return 'bg-neutral-50 text-neutral-700 border-neutral-200';
};

// Status badge component
const StatusBadge = ({
  status,
  value,
}: {
  status: boolean | string;
  value?: string;
}) => {
  const { t } = useTranslation();
  const isCompleted = status === true || status === 'completed' || status === 'cleared';
  const isPending = status === false || status === 'pending';
  const isFailed = status === 'failed' || status === 'blocked';

  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
        isCompleted
          ? 'bg-green-100 text-green-800'
          : isPending
            ? 'bg-amber-100 text-amber-800'
            : isFailed
              ? 'bg-red-100 text-red-800'
              : 'bg-neutral-100 text-neutral-800'
      }`}
    >
      {isCompleted && <CheckCircle className="w-4 h-4" />}
      {isPending && <Clock className="w-4 h-4" />}
      {isFailed && <XCircle className="w-4 h-4" />}
      {value || (isCompleted ? t('dischargeClearancesPage.statusBadge.cleared', 'Cleared') : isPending ? t('dischargeClearancesPage.statusBadge.pending', 'Pending') : t('dischargeClearancesPage.statusBadge.notStarted', 'Not Started'))}
    </span>
  );
};



// Clearance workflow stepper with progress bar
const ClearanceWorkflow = ({
  clearance,
  nextAction,
  currentStepId,
  billingSubStep,
  footerAction,
}: {
  clearance: ClearanceStatus;
  nextAction: DischargeNextAction | null;
  currentStepId?: WorkflowStepId;
  billingSubStep?: BillingSubStep;
  footerAction?: React.ReactNode;
}) => {
  const { t } = useTranslation();
  const billingDescription =
    billingSubStep === 'generate_bill'
      ? t('dischargeClearancesPage.workflow.billingDescGenerate', 'Generate final bill, then verify billing')
      : t('dischargeClearancesPage.workflow.billingDescVerify', 'Verify billing details');

  const steps: Array<{
    id: WorkflowStepId;
    title: string;
    icon: typeof Pill;
    cleared: boolean;
    timestamp: string | null;
    description: string;
  }> = [
    {
      id: 'pharmacy',
      title: t('dischargeClearancesPage.workflow.pharmacyClearance', 'Pharmacy Clearance'),
      icon: Pill,
      cleared: clearance.pharmacy_cleared,
      timestamp: clearance.pharmacy_cleared_at,
      description: t('dischargeClearancesPage.workflow.pharmacyDesc', 'Verify returned/unbilled medications'),
    },
    {
      id: 'billing',
      title: t('dischargeClearancesPage.workflow.billingClearance', 'Billing Clearance'),
      icon: Receipt,
      cleared: clearance.billing_cleared,
      timestamp: clearance.billing_cleared_at,
      description: billingDescription,
    },
    {
      id: 'payment',
      title: t('dischargeClearancesPage.workflow.paymentClearance', 'Payment Clearance'),
      icon: CreditCard,
      cleared: clearance.payment_cleared,
      timestamp: clearance.payment_cleared_at,
      description: t('dischargeClearancesPage.workflow.paymentDesc', 'Record payment details'),
    },
    {
      id: 'doctor',
      title: t('dischargeClearancesPage.workflow.doctorApproval', 'Doctor Approval'),
      icon: UserCheck,
      cleared: clearance.doctor_approved,
      timestamp: clearance.doctor_approved_at,
      description: t('dischargeClearancesPage.workflow.doctorDesc', 'Doctor final sign-off'),
    },
    {
      id: 'gate',
      title: t('dischargeClearancesPage.workflow.gatePassReady', 'Gate Pass Ready'),
      icon: BadgeCheck,
      cleared: clearance.doctor_approved,
      timestamp: clearance.doctor_approved_at,
      description: t('dischargeClearancesPage.workflow.gatePassDesc', 'Download gate pass after doctor approval'),
    },
  ];

  const completedSteps = steps.filter((s) => s.cleared).length;
  const progressPercent = (completedSteps / steps.length) * 100;
  const flowReady =
    nextAction === 'download_gate_pass' || nextAction === 'complete';

  return (
    <div className="bg-white rounded-lg border border-neutral-200 p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-neutral-900">{t('dischargeClearancesPage.workflow.dischargeProgress', 'Discharge Progress')}</h3>
          <span className="text-sm font-medium text-neutral-600">
            {completedSteps}/{steps.length} {t('dischargeClearancesPage.workflow.completed', 'completed')}
          </span>
        </div>
        <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-blue-600"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      <div className="space-y-4">
        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isCurrent = currentStepId === step.id && !step.cleared;
          return (
            <div key={step.id}>
              <div
                className={`flex items-start gap-4 p-3 rounded-lg transition-colors ${
                  isCurrent
                    ? 'bg-blue-50/80 ring-1 ring-blue-100'
                    : 'hover:bg-neutral-50'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 transition-all ${
                    step.cleared
                      ? 'bg-green-100 text-green-700'
                      : 'bg-neutral-100 text-neutral-400'
                  }`}
                >
                  {step.cleared ? (
                    <CheckCircle className="w-6 h-6" />
                  ) : (
                    <StepIcon className="w-6 h-6" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-medium ${
                      step.cleared ? 'text-neutral-900' : 'text-neutral-600'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-sm text-neutral-500">{step.description}</p>
                  {step.cleared && step.timestamp && (
                    <p className="text-xs text-green-600 mt-1">
                      ✓ {t('dischargeClearancesPage.workflow.completedLabel', 'Completed')} {formatDateTime(step.timestamp)}
                    </p>
                  )}
                </div>
              </div>
              {idx < steps.length - 1 && step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-green-300 my-1" />
              )}
              {idx < steps.length - 1 && !step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-neutral-200 my-1" />
              )}
            </div>
          );
        })}
      </div>

      <div
        className={`mt-6 p-4 rounded-lg border ${
          flowReady ? 'bg-green-50 border-green-200' : 'bg-blue-50 border-blue-200'
        }`}
      >
        <div className="flex items-start gap-2">
          {flowReady ? (
            <CheckCheck className="w-5 h-5 text-green-700 flex-shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
          )}
          <div className={`text-sm ${flowReady ? 'text-green-800' : 'text-blue-800'}`}>
            <p className="font-medium mb-1">{t('dischargeClearancesPage.workflow.statusLabel', 'Status:')}</p>
            <p>
              {nextAction
                ? flowReady
                  ? `✓ ${nextActionStatusHint(nextAction)}`
                  : `⚠ ${nextActionStatusHint(nextAction)}`
                : `⚠ ${t('dischargeClearancesPage.workflow.statusFallback', 'Complete all clearances before final approval.')}`}
            </p>
          </div>
        </div>
      </div>
      {footerAction ? <div className="mt-4 pt-2 border-t border-neutral-100">{footerAction}</div> : null}
    </div>
  );
};

const DischargeWorkflowFooter = ({
  nextAction,
  pendingAction,
  gatePass,
  onClearPharmacy,
  onGenerateBill,
  onClearBilling,
  onClearPayment,
  onApproveDischarge,
  onDownloadGatePass,
  onPrintGatePass,
}: {
  nextAction: DischargeNextAction;
  pendingAction: string;
  gatePass: GatePass | null;
  onClearPharmacy: () => void;
  onGenerateBill: () => void;
  onClearBilling: () => void;
  onClearPayment: () => void;
  onApproveDischarge: () => void;
  onDownloadGatePass: () => void;
  onPrintGatePass: () => void;
}) => {
  const { t } = useTranslation();
  const label = t(`dischargeClearancesPage.nextAction.${nextAction}`, nextActionLabel(nextAction));

  if (nextAction === 'complete') {
    return null;
  }

  if (nextAction === 'download_gate_pass') {
    return (
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={onDownloadGatePass}
          disabled={pendingAction === 'gate-download'}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50"
        >
          {pendingAction === 'gate-download' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {label}
        </button>
        {gatePass && (
          <button
            type="button"
            onClick={onPrintGatePass}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 border border-emerald-600 text-emerald-700 rounded-lg hover:bg-emerald-50 transition-colors font-medium"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        )}
      </div>
    );
  }

  const pendingKey =
    nextAction === 'clear_pharmacy'
      ? 'pharmacy'
      : nextAction === 'generate_final_bill'
        ? 'bill'
        : nextAction === 'clear_billing'
          ? 'billing'
          : nextAction === 'clear_payment'
            ? 'payment'
            : 'approve';

  const onClick =
    nextAction === 'clear_pharmacy'
      ? onClearPharmacy
      : nextAction === 'generate_final_bill'
        ? onGenerateBill
        : nextAction === 'clear_billing'
          ? onClearBilling
          : nextAction === 'clear_payment'
            ? onClearPayment
            : onApproveDischarge;

  const solidClass =
    nextAction === 'clear_pharmacy'
      ? 'bg-blue-600 text-white hover:bg-blue-700'
      : nextAction === 'generate_final_bill'
        ? 'bg-orange-600 text-white hover:bg-orange-700'
        : nextAction === 'clear_billing'
          ? 'bg-purple-600 text-white hover:bg-purple-700'
          : nextAction === 'clear_payment'
            ? 'bg-red-600 text-white hover:bg-red-700'
            : 'bg-green-600 text-white hover:bg-green-700';

  if (nextAction === 'clear_pharmacy') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pendingAction === pendingKey}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-blue-600 font-semibold hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
      >
        {pendingAction === pendingKey && <Loader2 className="w-4 h-4 animate-spin" />}
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pendingAction === pendingKey}
      className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg transition-colors font-medium disabled:opacity-50 ${solidClass}`}
    >
      {pendingAction === pendingKey && <Loader2 className="w-4 h-4 animate-spin" />}
      {label}
    </button>
  );
};

// Main Page
const DischargeClearancesPage: React.FC = () => {
  const toast = useToast();
  const { t } = useTranslation();

  // State
  const [activeDischarges, setActiveDischarges] = useState<ActiveDischarge[]>([]);
  const [finalBills, setFinalBills] = useState<FinalBillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'active' | 'bills'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [finalBillQuery, setFinalBillQuery] = useState({ patient_id: '', status: 'all' });
  const [finalBillPatientCatalog, setFinalBillPatientCatalog] = useState<Record<string, string>>({});
  const [selectedDischargeId, setSelectedDischargeId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Drawer state
  const [discharge, setDischarge] = useState<ActiveDischarge | null>(null);
  const [clearance, setClearance] = useState<ClearanceStatus | null>(null);
  const [finalBill, setFinalBill] = useState<FinalBill | null>(null);
  const [gatePass, setGatePass] = useState<GatePass | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Dialog states
  const [initiateDischargeDlgOpen, setInitiateDischargeDlgOpen] = useState(false);
  const [clearPharmacyDlgOpen, setClearPharmacyDlgOpen] = useState(false);
  const [generateBillDlgOpen, setGenerateBillDlgOpen] = useState(false);
  const [clearBillingDlgOpen, setClearBillingDlgOpen] = useState(false);
  const [clearPaymentDlgOpen, setClearPaymentDlgOpen] = useState(false);
  const [approveDlgOpen, setApproveDlgOpen] = useState(false);
  const [apiDetailsDlgOpen, setApiDetailsDlgOpen] = useState(false);
  const [viewBillDlgOpen, setViewBillDlgOpen] = useState(false);
  const [viewedFinalBill, setViewedFinalBill] = useState<FinalBill | null>(null);
  const [viewBillPatientLabel, setViewBillPatientLabel] = useState('');
  const [viewBillLoading, setViewBillLoading] = useState(false);
  const [viewBillLoadingDischargeId, setViewBillLoadingDischargeId] = useState<number | null>(null);
  const [viewDischargeLoadingId, setViewDischargeLoadingId] = useState<number | null>(null);

  // Form states
  const [initiateForm, setInitiateForm] = useState<InitiateDischargePayload>({
    patient_id: 0,
    appointment_id: 0,
    bed_id: 0,
    diagnosis_at_discharge: '',
    treatment_summary: '',
    condition_on_discharge: 'Stable',
    post_medications: '',
    home_care_instructions: '',
    follow_up_date: '',
    discharge_notes: '',
  });
  const [initiateFormErrors, setInitiateFormErrors] = useState<Record<string, string>>({});
  const [initiatePatients, setInitiatePatients] = useState<any[]>([]);
  const [bedFloors, setBedFloors] = useState<any[]>([]);
  const [doctorMap, setDoctorMap] = useState<Record<string, string>>({});
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientName, setSelectedPatientName] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);
  const [selectedAppointmentDisplay, setSelectedAppointmentDisplay] = useState('');
  const [selectedBedDetail, setSelectedBedDetail] = useState<{ floor: string; room: string; bed: string; detail: string } | null>(null);

  const [pharmacyNotes, setPharmacyNotes] = useState('');
  const [billingNotes, setBillingNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'bank_transfer' | 'other'>('cash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [billForm, setBillForm] = useState({
    discount_amount: 0,
    additional_doctor_visits: 0,
    gst_rate: 18,
    include_prior_opd_balance: false,
    notes: '',
    procedure_charges: [] as ProcedureCharge[],
  });

  const [pendingAction, setPendingAction] = useState<string>('');
  const [displayEnrichment, setDisplayEnrichment] = useState<{
    patients: Record<string, string>;
    bedsByDischargeId: Record<string, string>;
  }>({ patients: {}, bedsByDischargeId: {} });

  // Fetch active discharges
  const fetchActiveDischarges = useCallback(async () => {
    try {
      const response = await getActiveDischargesApi();
      setActiveDischarges(response.data || []);
    } catch (error) {
      showApiError(error, 'Failed to load active discharges');
    }
  }, []);

  // Fetch final bills
  const fetchFinalBills = useCallback(async () => {
    try {
      const response = await getFinalBillsApi(buildFinalBillsParams(finalBillQuery));
      const items = parseFinalBillsList(response.data);
      setFinalBills(items);
      setFinalBillPatientCatalog((prev) => mergeFinalBillPatientCatalog(items, prev));
    } catch (error) {
      showApiError(error, 'Failed to load final bills');
    }
  }, [finalBillQuery]);

  const handleViewFinalBillFromList = async (bill: FinalBillListItem) => {
    if (!isValidNumericId(bill.discharge_id)) {
      toast.toast.error(t('dischargeClearancesPage.toasts.billNotLinked', 'This bill is not linked to a valid discharge'));
      return;
    }
    const patientLabel =
      cleanDisplayValue(bill.patient_name) ||
      (isValidNumericId(bill.patient_id) ? `Patient #${bill.patient_id}` : '—');
    setViewBillPatientLabel(patientLabel);
    setViewedFinalBill(null);
    setViewBillDlgOpen(true);
    setViewBillLoading(true);
    setViewBillLoadingDischargeId(bill.discharge_id);
    try {
      const response = await getFinalBillApi(bill.discharge_id);
      setViewedFinalBill(response.data);
    } catch (error) {
      showApiError(error, 'Failed to load final bill');
      setViewBillDlgOpen(false);
    } finally {
      setViewBillLoading(false);
      setViewBillLoadingDischargeId(null);
    }
  };

  const refreshWorkflowFromApis = useCallback(
    async (dischargeId: number, mutationResponse?: unknown) => {
      let dischargeRecord = mutationResponse ? unwrapActiveDischargeFromApi(mutationResponse) : null;
      if (!dischargeRecord) {
        try {
          const dischargeRes = await getDischargeByIdApi(dischargeId);
          dischargeRecord = dischargeRes.data;
        } catch {
          dischargeRecord = null;
        }
      }
      if (dischargeRecord) setDischarge(dischargeRecord);

      let clearanceData: ClearanceStatus | null = null;
      try {
        const clearanceRes = await getClearanceStatusApi(dischargeId);
        clearanceData = unwrapClearanceStatusFromApi(clearanceRes);
      } catch {
        clearanceData = null;
      }
      if (!clearanceData && dischargeRecord) {
        clearanceData = mapDischargeToClearanceStatus(dischargeRecord);
      }
      if (clearanceData) setClearance(clearanceData);

      try {
        const billRes = await getFinalBillApi(dischargeId);
        setFinalBill(billRes?.data ?? null);
      } catch {
        setFinalBill(null);
      }

      const gateReady =
        Boolean(clearanceData?.doctor_approved) ||
        Boolean(clearanceData?.ready_for_discharge) ||
        Boolean(dischargeRecord?.gate_pass_number);
      if (gateReady) {
        try {
          const gateRes = await getGatePassApi(dischargeId);
          setGatePass(gateRes.data);
        } catch {
          setGatePass(null);
        }
      } else {
        setGatePass(null);
      }

      await fetchActiveDischarges();
    },
    [fetchActiveDischarges],
  );

  // Fetch patients + beds + doctors for initiate/detail enrichment
  const fetchInitiateMeta = useCallback(async () => {
    try {
      const [pRes, fRes, dRes]: any[] = await Promise.all([
        listPatientsApi({ page: 1, size: 500 }).catch(() => null),
        listFloorsApi().catch(() => null),
        listDoctorsApi({ page: 1, size: 100 }).catch(() => null),
      ]);
      if (pRes) {
        const data = pRes?.data ?? pRes;
        const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
        setInitiatePatients(items.filter((p: any) => !p.is_deleted));
      }
      if (fRes) {
        const floorsData: any = fRes?.data ?? fRes;
        const floorsList: any[] = Array.isArray(floorsData) ? floorsData : Array.isArray(floorsData?.items) ? floorsData.items : Array.isArray(floorsData?.data) ? floorsData.data : [];
        setBedFloors(floorsList);
      }
      if (dRes) {
        const dData = dRes?.data ?? dRes;
        const dItems: any[] = Array.isArray(dData) ? dData : Array.isArray(dData?.items) ? dData.items : Array.isArray(dData?.data) ? dData.data : [];
        const map: Record<string, string> = {};
        for (const doc of dItems) {
          const did = String(doc.id ?? doc.doctor_id ?? '');
          if (!did) continue;
          const name = formatPersonName(doc as any) || cleanDisplayValue((doc as any).name) || cleanDisplayValue((doc as any).doctor_name) || (did ? `Dr ${did}` : '');
          if (name) map[did] = name.startsWith('Dr') ? name : `Dr. ${name}`;
        }
        if (Object.keys(map).length) setDoctorMap((prev) => ({ ...prev, ...map }));
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (initiateDischargeDlgOpen && initiatePatients.length === 0) fetchInitiateMeta();
  }, [initiateDischargeDlgOpen, initiatePatients.length, fetchInitiateMeta]);

  const patientNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of initiatePatients as Record<string, unknown>[]) {
      const name = formatPersonName(p);
      if (name) map.set(String(p.id), name);
    }
    for (const floor of bedFloors as Record<string, unknown>[]) {
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          const pid = bed.patient_id ?? (bed.patient as Record<string, unknown> | undefined)?.id;
          if (pid && bed.patient_name) map.set(String(pid), String(bed.patient_name));
          if (pid && bed.patient) {
            const name = formatPersonName(bed.patient as Record<string, unknown>);
            if (name) map.set(String(pid), name);
          }
        }
      }
    }
    return map;
  }, [initiatePatients, bedFloors]);

  const finalBillPatientOptions = useMemo(() => {
    return Object.entries(finalBillPatientCatalog)
      .map(([id, catalogName]) => {
        const name =
          cleanDisplayValue(catalogName) ||
          patientNameById.get(id) ||
          displayEnrichment.patients[id] ||
          '';
        return { id, name };
      })
      .filter((entry) => entry.name)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [finalBillPatientCatalog, patientNameById, displayEnrichment.patients]);

  const bedDetailById = useMemo(() => {
    const map = new Map<string, { title: string; subtitle: string }>();
    for (const floor of bedFloors as Record<string, unknown>[]) {
      const floorLabel = `Floor ${floor.number ?? ''}${floor.name ? ` · ${floor.name}` : ''}`.replace(/^Floor\s·/, 'Floor').trim();
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        const roomLabel = `Room ${room.number ?? ''}${room.name ? ` · ${room.name}` : ''}`.trim();
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          const bedIdNum = Number(bed.id);
          const bedName =
            cleanDisplayValue(bed.name) ||
            cleanDisplayValue(bed.bed_number) ||
            cleanDisplayValue(bed.number) ||
            (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : '');
          const bedType = cleanDisplayValue(bed.type ?? bed.bed_type) || 'General';
          map.set(String(bed.id), {
            title: bedName || (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : 'Bed'),
            subtitle: joinDisplayParts(floorLabel, roomLabel, bedType),
          });
        }
      }
    }
    return map;
  }, [bedFloors]);

  const admittedPatients = useMemo(() => {
    if (bedFloors.length === 0) return [];
    const activePidSet = new Set((activeDischarges as any[]).map((d: any) => String(d.patient_id)));
    const activeAptSet = new Set((activeDischarges as any[]).map((d: any) => String(d.appointment_id)));
    const initMap = new Map<string, any>();
    for (const p of initiatePatients as any[]) initMap.set(String(p.id), p);
    const seen = new Set<string>();
    const result: any[] = [];
    for (const floor of bedFloors as any[]) {
      for (const room of (floor.rooms || []) as any[]) {
        for (const bed of (room.beds || []) as any[]) {
          const pid = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id;
          const status = String(bed.status || '').toLowerCase();
          if (!pid) continue;
          if (status !== 'occupied') continue;
          const pidStr = String(pid);
          if (seen.has(pidStr)) continue;
          if (activePidSet.has(pidStr)) continue;
          // also skip if any active discharge for that bed's patient appointment is already initiated - will be filtered by pid already
          seen.add(pidStr);
          const full = initMap.get(pidStr);
          if (full) {
            // extra check: if patient's IPD appointment already has active discharge, skip (handled by pid set)
            result.push(full);
          } else if (bed.patient) {
            const rawName = String(bed.patient.name || bed.patient.full_name || `${bed.patient.first_name || ''} ${bed.patient.last_name || ''}`.trim() || `Patient #${pidStr}`);
            const parts = rawName.trim().split(/\s+/);
            result.push({
              id: Number(pid),
              first_name: parts[0] || rawName,
              last_name: parts.slice(1).join(' ') || '',
              patient_code: bed.patient.patient_code || (bed as any).patient_code || `PAT-${pidStr}`,
              phone: bed.patient.phone || '',
              ...bed.patient,
            });
          } else {
            result.push({ id: Number(pid), first_name: `Patient`, last_name: `#${pidStr}`, patient_code: `PAT-${pidStr}`, phone: '' });
          }
        }
      }
    }
    // also ensure we don't show patients whose admission_status is already 'Discharged' - filter by active discharge appointment ids via patient appointments check is done on selection
    void activeAptSet;
    return result;
  }, [initiatePatients, bedFloors, activeDischarges]);

  const filteredInitiatePatients = useMemo(() => {
    const pool = admittedPatients;
    if (!patientSearch.trim()) return pool;
    if (selectedPatientName && patientSearch.trim() === selectedPatientName.trim()) return pool;
    const q = patientSearch.toLowerCase().trim();
    return pool.filter((p: any) => {
      const name = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase();
      return name.includes(q) || String(p.patient_code || '').toLowerCase().includes(q) || String(p.phone || '').includes(q) || String(p.id).includes(q);
    });
  }, [admittedPatients, patientSearch, selectedPatientName]);

  const findBedWithContextForPatient = useCallback((patientId: number) => {
    for (const floor of bedFloors as any[]) {
      for (const room of (floor.rooms || []) as any[]) {
        for (const bed of (room.beds || []) as any[]) {
          const pid = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id;
          if (String(pid) === String(patientId)) return { floor, room, bed };
        }
      }
    }
    return null;
  }, [bedFloors]);

  const findBedForPatient = useCallback((patientId: number) => {
    const ctx = findBedWithContextForPatient(patientId);
    return ctx?.bed || null;
  }, [findBedWithContextForPatient]);

  const findBedContextByBedId = useCallback((bedId: number) => {
    for (const floor of bedFloors as Record<string, unknown>[]) {
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          if (String(bed.id) === String(bedId)) return { floor, room, bed };
        }
      }
    }
    return null;
  }, [bedFloors]);

  const resolveDischargePatientName = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const nested = formatPersonName(d.patient as Record<string, unknown> | undefined);
      if (nested) return nested;
      const rowName = cleanDisplayValue(d.patient_name);
      if (rowName) return rowName;
      const fromFinalBills = finalBillPatientCatalog[String(d.patient_id)];
      if (fromFinalBills) return fromFinalBills;
      const mapped = patientNameById.get(String(d.patient_id));
      if (mapped) return mapped;
      const fetched = displayEnrichment.patients[String(d.patient_id)];
      if (fetched) return fetched;
      return '—';
    },
    [patientNameById, displayEnrichment.patients, finalBillPatientCatalog],
  );

  const resolveDischargeDoctorName = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const mapped = doctorMap[String(d.doctor_id)];
      if (mapped) return mapped;
      const nested = formatPersonName(d.doctor as Record<string, unknown> | undefined);
      if (nested) return formatDoctorDisplayName(nested);
      const rowName = cleanDisplayValue(d.doctor_name as string | undefined);
      if (rowName) return formatDoctorDisplayName(rowName);
      return '—';
    },
    [doctorMap],
  );

  const enrichDischargeRecordForDrawer = useCallback(
    async (d: ActiveDischarge, hints?: { patientName?: string }) => {
      const row = d as ActiveDischarge & Record<string, unknown>;
      const patientUpdates: Record<string, string> = {};
      const bedUpdates: Record<string, string> = {};

      let patientName =
        formatPersonName(row.patient as Record<string, unknown> | undefined) ||
        cleanDisplayValue(row.patient_name) ||
        cleanDisplayValue(hints?.patientName) ||
        finalBillPatientCatalog[String(d.patient_id)] ||
        patientNameById.get(String(d.patient_id)) ||
        '';

      if (!patientName && isValidNumericId(d.patient_id)) {
        try {
          const res: unknown = await getPatientByIdApi(d.patient_id);
          const patient = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>;
          patientName = formatPersonName(patient);
        } catch {
          /* ignore */
        }
      }
      if (patientName) patientUpdates[String(d.patient_id)] = patientName;

      const doctorFromRow =
        formatPersonName(row.doctor as Record<string, unknown> | undefined) ||
        cleanDisplayValue(row.doctor_name as string | undefined);
      if (doctorFromRow) {
        setDoctorMap((prev) => ({
          ...prev,
          [String(d.doctor_id)]: formatDoctorDisplayName(doctorFromRow),
        }));
      } else if (isValidNumericId(d.doctor_id) && !doctorMap[String(d.doctor_id)]) {
        try {
          const res: unknown = await getDoctorByIdApi(d.doctor_id);
          const doc = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>;
          const docName = formatPersonName(doc) || cleanDisplayValue(doc.name as string);
          if (docName) {
            setDoctorMap((prev) => ({
              ...prev,
              [String(d.doctor_id)]: formatDoctorDisplayName(docName),
            }));
          }
        } catch {
          /* ignore */
        }
      }

      let bedLine = extractBedLineFromRecord(row);
      if (!bedLine && isValidNumericId(d.appointment_id)) {
        try {
          const res: unknown = await getAppointmentByIdApi(d.appointment_id);
          const appointment = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>;
          bedLine = extractBedLineFromRecord(appointment);
        } catch {
          /* ignore */
        }
      }

      if (bedLine) bedUpdates[String(d.id)] = bedLine;

      if (Object.keys(patientUpdates).length > 0 || Object.keys(bedUpdates).length > 0) {
        setDisplayEnrichment((prev) => ({
          patients: { ...prev.patients, ...patientUpdates },
          bedsByDischargeId: { ...prev.bedsByDischargeId, ...bedUpdates },
        }));
      }
    },
    [doctorMap, finalBillPatientCatalog, patientNameById],
  );

  const loadDischargeDetail = useCallback(
    async (dischargeId: number, hints?: { patientName?: string }) => {
      if (!isValidNumericId(dischargeId)) {
        toast.toast.error(t('dischargeClearancesPage.toasts.invalidDischarge', 'Invalid discharge record'));
        return;
      }
      setSelectedDischargeId(dischargeId);
      setDrawerLoading(true);
      try {
        if (Object.keys(doctorMap).length === 0) {
          await fetchInitiateMeta();
        }

        const [dischargeRes, clearanceRes, billRes] = await Promise.all([
          getDischargeByIdApi(dischargeId),
          getClearanceStatusApi(dischargeId),
          getFinalBillApi(dischargeId).catch(() => null),
        ]);

        setDischarge(dischargeRes.data);
        let clearanceData = unwrapClearanceStatusFromApi(clearanceRes);
        if (!clearanceData && dischargeRes.data) {
          clearanceData = mapDischargeToClearanceStatus(dischargeRes.data);
        }
        if (!clearanceData) {
          throw new Error('Invalid clearance status response');
        }
        setClearance(clearanceData);

        if (billRes && billRes.data) {
          setFinalBill(billRes.data);
        } else {
          setFinalBill(null);
        }

        const gateReady =
          clearanceData.doctor_approved ||
          clearanceData.ready_for_discharge ||
          Boolean(cleanDisplayValue(dischargeRes.data.gate_pass_number));
        if (gateReady) {
          try {
            const gateRes = await getGatePassApi(dischargeId);
            setGatePass(gateRes.data);
          } catch {
            setGatePass(null);
          }
        } else {
          setGatePass(null);
        }

        await enrichDischargeRecordForDrawer(dischargeRes.data, hints);

        setDrawerOpen(true);
      } catch (error) {
        showApiError(error, 'Failed to load discharge details');
      } finally {
        setDrawerLoading(false);
      }
    },
    [toast, doctorMap, fetchInitiateMeta, enrichDischargeRecordForDrawer],
  );

  const handleViewDischargeFromBill = useCallback(
    async (bill: FinalBillListItem) => {
      if (!isValidNumericId(bill.discharge_id)) {
        toast.toast.error(t('dischargeClearancesPage.toasts.billNotLinked', 'This bill is not linked to a valid discharge'));
        return;
      }
      setViewDischargeLoadingId(bill.discharge_id);
      try {
        await loadDischargeDetail(bill.discharge_id, {
          patientName: cleanDisplayValue(bill.patient_name),
        });
      } finally {
        setViewDischargeLoadingId(null);
      }
    },
    [loadDischargeDetail, toast],
  );

  const resolveDischargeBedLine = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const enriched = displayEnrichment.bedsByDischargeId[String(d.id)];
      if (enriched) return enriched;

      const fromRow = extractBedLineFromRecord(d);
      if (fromRow) return fromRow;

      if (isValidNumericId(d.bed_id)) {
        const mapped = bedDetailById.get(String(d.bed_id));
        if (mapped) {
          const line = joinDisplayParts(mapped.title, mapped.subtitle);
          if (line) return line;
        }
        const ctxByBed = findBedContextByBedId(Number(d.bed_id));
        if (ctxByBed) {
          const line = buildBedLineFromContext(ctxByBed as Parameters<typeof buildBedLineFromContext>[0], Number(d.bed_id));
          if (line) return line;
        }
      }

      const ctxByPatient = findBedWithContextForPatient(Number(d.patient_id));
      if (ctxByPatient) {
        const line = buildBedLineFromContext(
          ctxByPatient as Parameters<typeof buildBedLineFromContext>[0],
          isValidNumericId(d.bed_id) ? Number(d.bed_id) : undefined,
        );
        if (line) return line;
      }

      return '—';
    },
    [displayEnrichment.bedsByDischargeId, bedDetailById, findBedContextByBedId, findBedWithContextForPatient],
  );

  useEffect(() => {
    let cancelled = false;

    const enrichDischargeDisplay = async () => {
      if (activeDischarges.length === 0) {
        setDisplayEnrichment({ patients: {}, bedsByDischargeId: {} });
        return;
      }

      const patients: Record<string, string> = {};
      const bedsByDischargeId: Record<string, string> = {};

      for (const d of activeDischarges) {
        const row = d as ActiveDischarge & Record<string, unknown>;
        const inlineName = cleanDisplayValue(row.patient_name) || formatPersonName(row.patient as Record<string, unknown>);
        if (inlineName) patients[String(d.patient_id)] = inlineName;

        const inlineBed = extractBedLineFromRecord(row);
        if (inlineBed) bedsByDischargeId[String(d.id)] = inlineBed;
      }

      for (const d of activeDischarges) {
        if (bedsByDischargeId[String(d.id)]) continue;
        if (isValidNumericId(d.bed_id)) {
          const mapped = bedDetailById.get(String(d.bed_id));
          if (mapped) {
            const line = joinDisplayParts(mapped.title, mapped.subtitle);
            if (line) bedsByDischargeId[String(d.id)] = line;
          }
        }
      }

      const patientIdsToFetch = [...new Set(activeDischarges.map((d) => d.patient_id))].filter((pid) => {
        const key = String(pid);
        return !patients[key] && !patientNameById.has(key);
      });

      await Promise.all(
        patientIdsToFetch.slice(0, 40).map(async (pid) => {
          try {
            const res: any = await getPatientByIdApi(pid);
            const patient = (res?.data ?? res) as Record<string, unknown>;
            const name = formatPersonName(patient);
            if (name) patients[String(pid)] = name;
          } catch {
            /* ignore per-row lookup failures */
          }
        }),
      );

      const dischargesNeedingBed = activeDischarges.filter(
        (d) => !bedsByDischargeId[String(d.id)] && isValidNumericId(d.appointment_id),
      );

      await Promise.all(
        dischargesNeedingBed.slice(0, 40).map(async (d) => {
          try {
            const res: any = await getAppointmentByIdApi(d.appointment_id);
            const appointment = (res?.data ?? res) as Record<string, unknown>;
            const bedLine = extractBedLineFromRecord(appointment);
            if (bedLine) bedsByDischargeId[String(d.id)] = bedLine;
          } catch {
            /* ignore per-row lookup failures */
          }
        }),
      );

      if (!cancelled) {
        setDisplayEnrichment({ patients, bedsByDischargeId });
      }
    };

    enrichDischargeDisplay();
    return () => {
      cancelled = true;
    };
  }, [activeDischarges, patientNameById, bedDetailById]);

  const handleInitiatePatientSelect = useCallback(async (patient: any) => {
    const pid = Number(patient.id);
    const pname = `${patient.first_name || ''} ${patient.last_name || ''}`.trim() || patient.patient_code || String(pid);
    setSelectedPatientName(pname);
    setPatientSearch(pname);
    setShowPatientDropdown(false);
    const ctx = findBedWithContextForPatient(pid);
    const bed = ctx?.bed;
    const bedId = bed?.id ? Number(bed.id) : 0;
    if (ctx) {
      const floorLabel = ctx.floor ? `Floor ${ctx.floor.number ?? ''} - ${ctx.floor.name || ''}`.trim() : '';
      const roomLabel = ctx.room ? `Room ${ctx.room.number ?? ''} - ${ctx.room.name || ''}`.trim() : '';
      const bedLabel = bed ? `${bed.name || `Bed #${bed.id}`} (${bed.type || 'General'})` : '';
      setSelectedBedDetail({ floor: floorLabel, room: roomLabel, bed: bedLabel, detail: [floorLabel, roomLabel, bedLabel].filter(Boolean).join(' • ') });
    } else {
      setSelectedBedDetail(null);
    }
    let appointmentId: number | null = null;
    let appointmentDisplay = '';
    try {
      const apRes: any = await getPatientAppointmentsApi(pid).catch(async () => {
        const { listAppointmentsApi } = await import('@/api/api');
        return listAppointmentsApi({ patient_id: pid, page: 1, size: 20 } as any).catch(() => null);
      });
      const apData = apRes?.data ?? apRes;
      const allApItems: any[] = Array.isArray(apData) ? apData : Array.isArray(apData?.items) ? apData.items : Array.isArray(apData?.data) ? apData.data : [];
      const activeAptSetForSelect = new Set((activeDischarges as any[]).map((d: any) => String(d.appointment_id)));
      // Only IPD appointments that started admission (exclude OPD etc, exclude cancelled/discharged, exclude already initiated)
      const ipdItems = allApItems.filter((a: any) => {
        const type = String(a.appointment_type ?? a.type ?? a.appointmentType ?? '').trim().toUpperCase();
        if (type !== 'IPD') return false;
        const apStatus = String(a.appointment_status ?? a.status ?? '').toLowerCase();
        const admStatus = String(a.admission_status ?? '').toLowerCase();
        if (apStatus === 'cancelled' || apStatus === 'canceled') return false;
        if (admStatus.includes('discharge')) return false;
        const aid = String(a.id ?? a.appointment_id ?? '');
        if (activeAptSetForSelect.has(aid)) return false;
        return true;
      });
      let pool = ipdItems.length > 0 ? ipdItems : allApItems.filter((a: any) => {
        const t = String(a.appointment_type ?? a.type ?? '').toUpperCase();
        if (t !== 'IPD') return false;
        const aid = String(a.id ?? a.appointment_id ?? '');
        return !activeAptSetForSelect.has(aid);
      });
      // if still no IPD available and patient has active discharge, inform
      if (pool.length === 0 && allApItems.some((a: any) => activeAptSetForSelect.has(String(a.id ?? a.appointment_id)))) {
        toast.toast.error(t('dischargeClearancesPage.toasts.dischargeAlreadyInitiated', 'Discharge already initiated for this patient’s appointment - cannot initiate again.'));
        setSelectedAppointmentDisplay('');
        setInitiateForm((prev) => ({ ...prev, patient_id: pid, appointment_id: 0, bed_id: bedId ? bedId : prev.bed_id }));
        return;
      }
      const sorted = pool.length > 0 ? pool.sort((a: any, b: any) => String(b.admission_date || b.created_at || b.appointment_date || b.appointment_time || b.date || '').localeCompare(String(a.admission_date || a.created_at || a.appointment_date || a.appointment_time || a.date || ''))) : [];
      const best = sorted[0] as any;
      if (best) {
        appointmentId = Number(best.id ?? best.appointment_id ?? best.appointmentId);
        appointmentDisplay = String(best.appointment_number ?? best.appointment_no ?? best.number ?? best.code ?? best.appointment_code ?? (appointmentId ? `APT-${appointmentId}` : ''));
        if (!appointmentDisplay || appointmentDisplay === `APT-${appointmentId}`) {
          const num = String(best.appointment_number || best.number || best.id || '').trim();
          if (num && !num.startsWith('APT')) appointmentDisplay = num.startsWith('apt') || num.includes('-') ? num : `APT-${num}`;
        }
      } else {
        toast.toast.error(t('dischargeClearancesPage.toasts.noIpdAppointment', 'No IPD appointment found for this admitted patient. Please ensure patient has an IPD admission.'));
      }
    } catch {}
    if (appointmentDisplay) setSelectedAppointmentDisplay(appointmentDisplay);
    else if (appointmentId) setSelectedAppointmentDisplay(`APT-${appointmentId}`);
    else setSelectedAppointmentDisplay('');
    setInitiateForm((prev) => ({
      ...prev,
      patient_id: pid,
      appointment_id: appointmentId && !isNaN(appointmentId) ? appointmentId : prev.appointment_id,
      bed_id: bedId ? bedId : prev.bed_id,
    }));
    setInitiateFormErrors((prev) => {
      const n = { ...prev };
      delete n.patient_id;
      if (bedId) delete n.bed_id;
      if (appointmentId) delete n.appointment_id;
      return n;
    });
  }, [findBedWithContextForPatient, activeDischarges]);

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchActiveDischarges(), fetchFinalBills(), fetchInitiateMeta()]);
      setLoading(false);
    };
    loadData();
  }, [fetchActiveDischarges, fetchFinalBills, fetchInitiateMeta]);

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchActiveDischarges(), fetchFinalBills(), fetchInitiateMeta()]);
    setRefreshing(false);
    toast.toast.success(t('dischargeClearancesPage.toasts.dataRefreshed', 'Data refreshed successfully'));
  };

  // Initiate discharge
  const handleInitiateDischarge = async () => {
    const errors: Record<string, string> = {};
    if (!initiateForm.patient_id || initiateForm.patient_id <= 0) errors.patient_id = 'Patient ID is required';
    if (!initiateForm.appointment_id || initiateForm.appointment_id <= 0) errors.appointment_id = 'Appointment ID is required';
    if (!initiateForm.bed_id || initiateForm.bed_id <= 0) errors.bed_id = 'Bed ID is required';
    if (!initiateForm.diagnosis_at_discharge.trim()) errors.diagnosis_at_discharge = 'Diagnosis at discharge is required';
    if (!initiateForm.treatment_summary.trim()) errors.treatment_summary = 'Treatment summary is required';
    if (!initiateForm.condition_on_discharge) errors.condition_on_discharge = 'Condition on discharge is required';
    if (!initiateForm.follow_up_date) errors.follow_up_date = 'Follow-up date is required';
    if (Object.keys(errors).length > 0) {
      setInitiateFormErrors(errors);
      toast.toast.error(t('dischargeClearancesPage.toasts.fillMandatoryFields', 'Please fill all mandatory fields'));
      return;
    }
    setInitiateFormErrors({});
    setPendingAction('initiate');
    try {
      const response = await initiateDischargeApi(initiateForm);
      toast.toast.success(t('dischargeClearancesPage.toasts.dischargeInitiated', 'Discharge initiated successfully'));
      const bedIdToRelease = initiateForm.bed_id || (response.data as any)?.bed_id;
      const notesToRelease = initiateForm.discharge_notes?.trim() || initiateForm.treatment_summary?.trim() || 'Patient discharged - bed released on initiate';
      setInitiateDischargeDlgOpen(false);
      setInitiateForm({
        patient_id: 0,
        appointment_id: 0,
        bed_id: 0,
        diagnosis_at_discharge: '',
        treatment_summary: '',
        condition_on_discharge: 'Stable',
        post_medications: '',
        home_care_instructions: '',
        follow_up_date: '',
        discharge_notes: '',
      });
      setInitiateFormErrors({});
      setSelectedPatientName('');
      setPatientSearch('');
      setShowPatientDropdown(false);
      setSelectedAppointmentDisplay('');
      setSelectedBedDetail(null);
      // Perfect process: free bed so patient no longer shows on Bed Allocation
      if (bedIdToRelease) {
        try {
          await releaseBedApi(bedIdToRelease, { dischargeNotes: notesToRelease });
          // also free local bed state so admitted list updates instantly
          setBedFloors((prev) =>
            (prev as any[]).map((floor: any) => ({
              ...floor,
              rooms: (floor.rooms || []).map((room: any) => ({
                ...room,
                beds: (room.beds || []).map((bed: any) =>
                  String(bed.id) === String(bedIdToRelease) ? { ...bed, status: 'Available', patient: null, patient_id: null, patient_name: null } : bed
                ),
              })),
            }))
          );
        } catch (releaseErr) {
          console.warn('Bed auto-release after initiate failed:', releaseErr);
        }
      }
      await fetchActiveDischarges();
      if (response.data?.id) {
        setSelectedDischargeId(response.data.id);
        await loadDischargeDetail(response.data.id);
      }
    } catch (error) {
      showApiError(error, 'Failed to initiate discharge');
    } finally {
      setPendingAction('');
    }
  };

  // Clear pharmacy
  const handleClearPharmacy = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('pharmacy');
    try {
      const response = await clearPharmacyApi(selectedDischargeId, { notes: pharmacyNotes });
      toast.toast.success(t('dischargeClearancesPage.toasts.pharmacyCleared', 'Pharmacy clearance completed'));
      setClearPharmacyDlgOpen(false);
      setPharmacyNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear pharmacy');
    } finally {
      setPendingAction('');
    }
  };

  // Generate final bill
  const handleGenerateBill = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('bill');
    try {
      const payload = {
        discount_amount: billForm.discount_amount,
        additional_doctor_visits: billForm.additional_doctor_visits,
        gst_rate: billForm.gst_rate,
        procedure_charges: billForm.procedure_charges,
        include_prior_opd_balance: billForm.include_prior_opd_balance,
        notes: billForm.notes,
      };
      await generateFinalBillApi(selectedDischargeId, payload);
      toast.toast.success(t('dischargeClearancesPage.toasts.billGenerated', 'Final bill generated successfully'));
      setGenerateBillDlgOpen(false);
      setBillForm({
        discount_amount: 0,
        additional_doctor_visits: 0,
        gst_rate: 18,
        include_prior_opd_balance: false,
        notes: '',
        procedure_charges: [],
      });
      await refreshWorkflowFromApis(selectedDischargeId);
      await fetchFinalBills();
    } catch (error) {
      showApiError(error, 'Failed to generate final bill');
    } finally {
      setPendingAction('');
    }
  };

  // Clear billing
  const handleClearBilling = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('billing');
    try {
      const response = await clearBillingApi(selectedDischargeId, { notes: billingNotes });
      toast.toast.success(t('dischargeClearancesPage.toasts.billingCleared', 'Billing clearance completed'));
      setClearBillingDlgOpen(false);
      setBillingNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear billing');
    } finally {
      setPendingAction('');
    }
  };

  // Clear payment
  const handleClearPayment = async () => {
    if (!selectedDischargeId) return;
    if (paymentMethod !== 'cash' && !transactionRef) {
      toast.toast.error(t('dischargeClearancesPage.toasts.transactionRefRequired', 'Transaction reference is required for non-cash payments'));
      return;
    }
    setPendingAction('payment');
    try {
      const response = await clearPaymentApi(selectedDischargeId, {
        payment_method: paymentMethod,
        transaction_ref: transactionRef,
        notes: paymentNotes,
      });
      toast.toast.success(t('dischargeClearancesPage.toasts.paymentCleared', 'Payment clearance completed'));
      setClearPaymentDlgOpen(false);
      setPaymentMethod('cash');
      setTransactionRef('');
      setPaymentNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear payment');
    } finally {
      setPendingAction('');
    }
  };

  // Approve discharge
  const handleApproveDischarge = async () => {
    if (!selectedDischargeId) return;
    if (!clearance?.pharmacy_cleared || !clearance?.billing_cleared || !clearance?.payment_cleared) {
      toast.toast.error(t('dischargeClearancesPage.toasts.allClearancesRequired', 'All clearances must be completed before approval'));
      return;
    }
    setPendingAction('approve');
    try {
      const response = await approveDischargeiApi(selectedDischargeId);
      toast.toast.success(t('dischargeClearancesPage.toasts.dischargeApproved', 'Discharge approved successfully'));
      setApproveDlgOpen(false);
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to approve discharge');
    } finally {
      setPendingAction('');
    }
  };

  // Print gate pass
  const handlePrintGatePass = () => {
    if (!gatePass) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Gate Pass - ${gatePass.gate_pass_number}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; border: 3px solid #1e40af; padding: 30px; }
            .header { text-align: center; border-bottom: 2px solid #1e40af; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #1e40af; }
            .subtitle { font-size: 14px; color: #666; margin-top: 5px; }
            .field { display: flex; margin: 12px 0; }
            .label { font-weight: bold; width: 150px; color: #333; }
            .value { flex: 1; color: #555; }
            .section { margin-top: 20px; }
            .footer { text-align: center; margin-top: 30px; border-top: 2px solid #1e40af; padding-top: 20px; font-size: 12px; color: #666; }
            @media print { body { margin: 0; padding: 10px; } }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="title">🏥 GATE PASS</div>
              <div class="subtitle">Hospital Discharge Authorization</div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Gate Pass #:</span>
                <span class="value">${gatePass.gate_pass_number}</span>
              </div>
              <div class="field">
                <span class="label">Discharge #:</span>
                <span class="value">${gatePass.discharge_number}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Patient:</span>
                <span class="value">${gatePass.patient_name}</span>
              </div>
              <div class="field">
                <span class="label">Patient Code:</span>
                <span class="value">${gatePass.patient_code}</span>
              </div>
              <div class="field">
                <span class="label">Doctor:</span>
                <span class="value">${gatePass.doctor_name}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Ward:</span>
                <span class="value">${gatePass.ward_name}</span>
              </div>
              <div class="field">
                <span class="label">Bed:</span>
                <span class="value">${gatePass.bed_number}</span>
              </div>
              <div class="field">
                <span class="label">Admission:</span>
                <span class="value">${formatDate(gatePass.admission_date)}</span>
              </div>
              <div class="field">
                <span class="label">Discharge:</span>
                <span class="value">${formatDate(gatePass.discharge_date)}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Payment Status:</span>
                <span class="value">${gatePass.payment_status}</span>
              </div>
              <div class="field">
                <span class="label">Authorized By:</span>
                <span class="value">${gatePass.authorized_by}</span>
              </div>
              <div class="field">
                <span class="label">Issued At:</span>
                <span class="value">${formatDateTime(gatePass.issued_at)}</span>
              </div>
            </div>
            <div class="footer">
              <p>This gate pass authorizes the patient to proceed to the hospital exit.</p>
              <p>Date Printed: ${new Date().toLocaleString()}</p>
            </div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 250);
  };

  const handleDownloadGatePass = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('gate-download');
    try {
      const blob = await downloadGatePassApi(selectedDischargeId);
      const passNo =
        cleanDisplayValue(discharge?.gate_pass_number) ||
        cleanDisplayValue(gatePass?.gate_pass_number) ||
        String(selectedDischargeId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gate-pass-${passNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.toast.success(t('dischargeClearancesPage.toasts.gatePassDownloaded', 'Gate pass downloaded'));
    } catch (error) {
      if (gatePass) {
        handlePrintGatePass();
        toast.toast.info(t('dischargeClearancesPage.toasts.gatePassDownloadUnavailable', 'PDF download unavailable — opened print view instead'));
      } else {
        showApiError(error, 'Failed to download gate pass');
      }
    } finally {
      setPendingAction('');
    }
  };

  const dischargeNextAction = useMemo(() => {
    if (!clearance) return null;
    return resolveDischargeNextAction(clearance, finalBill);
  }, [clearance, finalBill]);

  const workflowStepId = useMemo(
    () => (dischargeNextAction ? nextActionToStepId(dischargeNextAction) ?? undefined : undefined),
    [dischargeNextAction],
  );

  const billingSubStep = useMemo(() => {
    if (!clearance) return undefined;
    return resolveBillingSubStep(clearance, finalBill);
  }, [clearance, finalBill]);

  const showGatePassCard = Boolean(
    clearance?.doctor_approved && (gatePass || cleanDisplayValue(discharge?.gate_pass_number)),
  );

  // Calculate statistics
  const stats = useMemo(() => {
    return {
      active: activeDischarges.length,
      pharmacyPending: activeDischarges.filter((d) => !d.pharmacy_cleared).length,
      billingPending: activeDischarges.filter((d) => !d.billing_cleared).length,
      paymentPending: activeDischarges.filter((d) => !d.payment_cleared).length,
      ready: activeDischarges.filter(
        (d) =>
          d.pharmacy_cleared &&
          d.billing_cleared &&
          d.payment_cleared &&
          d.doctor_approved
      ).length,
    };
  }, [activeDischarges]);

  // Filter active discharges
  const filteredDischarges = useMemo(() => {
    let result = activeDischarges;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.discharge_number.toLowerCase().includes(q) ||
          d.patient_id.toString().includes(q) ||
          d.appointment_id.toString().includes(q) ||
          d.doctor_id.toString().includes(q) ||
          d.bed_id.toString().includes(q)
      );
    }

    if (statusFilter !== 'all') {
      if (statusFilter === 'pharmacy_pending') {
        result = result.filter((d) => !d.pharmacy_cleared);
      } else if (statusFilter === 'billing_pending') {
        result = result.filter((d) => !d.billing_cleared);
      } else if (statusFilter === 'payment_pending') {
        result = result.filter((d) => !d.payment_cleared);
      } else if (statusFilter === 'doctor_pending') {
        result = result.filter((d) => !d.doctor_approved);
      } else if (statusFilter === 'ready') {
        result = result.filter(
          (d) =>
            d.pharmacy_cleared &&
            d.billing_cleared &&
            d.payment_cleared &&
            d.doctor_approved
        );
      }
    }

    return result;
  }, [activeDischarges, searchQuery, statusFilter]);

  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-neutral-800 px-3 sm:px-4 lg:px-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title={t('dischargeClearancesPage.page.title', 'Discharge & Clearances')}
            subtitle={t('dischargeClearancesPage.page.subtitle', 'Manage inpatient discharge, clearances, billing and final gate approval.')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 hover:bg-neutral-100 rounded-lg transition-colors disabled:opacity-50 border border-transparent hover:border-neutral-200 bg-white shadow-xs"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin text-blue-600' : 'text-neutral-500'}`} />
          </button>
          <div className="relative min-w-0 w-full sm:w-auto">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              placeholder={t('dischargeClearancesPage.page.searchPlaceholder', 'Search...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-auto min-w-0 pl-9 pr-4 py-2 border border-neutral-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white shadow-xs"
            />
          </div>
          <button
            onClick={() => {
              setInitiateFormErrors({});
              setInitiateDischargeDlgOpen(true);
            }}
            className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('dischargeClearancesPage.page.initiateDischarge', 'Initiate Discharge')}</span>
          </button>
        </div>
      </div>

      <div className="w-full space-y-6">
        {/* Statistics */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <StatCard
              title={t('dischargeClearancesPage.stats.activeDischarges', 'Active Discharges')}
              value={stats.active}
              icon={LogOut}
              color="blue"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.pharmacyPending', 'Pharmacy Pending')}
              value={stats.pharmacyPending}
              icon={Pill}
              color="amber"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.billingPending', 'Billing Pending')}
              value={stats.billingPending}
              icon={Receipt}
              color="amber"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.paymentPending', 'Payment Pending')}
              value={stats.paymentPending}
              icon={CreditCard}
              color="rose"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.readyForDischarge', 'Ready for Discharge')}
              value={stats.ready}
              icon={CheckCircle}
              color="emerald"
            />
          </div>

        {/* Tab buttons */}
        <div className="flex gap-2 mb-6 border-b border-neutral-200">
          {(['active', 'bills'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSelectedTab(tab)}
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors ${
                selectedTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {tab === 'active' ? t('dischargeClearancesPage.tabs.activeDischarges', 'Active Discharges') : t('dischargeClearancesPage.tabs.finalBills', 'Final Bills')}
            </button>
          ))}
        </div>

        {/* Active Discharges Tab */}
        {selectedTab === 'active' && (
          <div>
            {/* Filter */}
            <div className="mb-6 flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">{t('dischargeClearancesPage.filters.allStatus', 'All Status')}</option>
                <option value="pharmacy_pending">{t('dischargeClearancesPage.filters.pharmacyPending', 'Pharmacy Pending')}</option>
                <option value="billing_pending">{t('dischargeClearancesPage.filters.billingPending', 'Billing Pending')}</option>
                <option value="payment_pending">{t('dischargeClearancesPage.filters.paymentPending', 'Payment Pending')}</option>
                <option value="doctor_pending">{t('dischargeClearancesPage.filters.doctorApprovalPending', 'Doctor Approval Pending')}</option>
                <option value="ready">{t('dischargeClearancesPage.filters.readyForDischarge', 'Ready for Discharge')}</option>
              </select>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-neutral-600">{t('dischargeClearancesPage.loading.discharges', 'Loading discharges...')}</p>
              </div>
            ) : filteredDischarges.length === 0 ? (
              <div className="bg-white rounded-lg border border-neutral-200 p-12 text-center">
                <LogOut className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                <p className="text-neutral-600 font-medium">{t('dischargeClearancesPage.empty.noDischarges', 'No Active Discharges')}</p>
                <p className="text-neutral-500 text-sm mt-1">
                  {t('dischargeClearancesPage.empty.noDischargesDesc', 'Patients currently undergoing discharge processing will appear here.')}
                </p>
                <button
                  onClick={() => {
                    setInitiateFormErrors({});
                    setInitiateDischargeDlgOpen(true);
                  }}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {t('dischargeClearancesPage.page.initiateDischarge', 'Initiate Discharge')}
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto min-w-0 table-scroll-safe">
                  <table className="w-full min-w-[1000px] table-auto">
                    <colgroup>
                      <col className="w-[4%]" />
                      <col className="w-[12%]" />
                      <col className="w-[13%]" />
                      <col className="w-[16%]" />
                      <col className="w-[12%]" />
                      <col className="w-[14%]" />
                      <col className="w-[14%]" />
                      <col className="w-[15%]" />
                    </colgroup>
                    <thead className="bg-neutral-50 border-b border-neutral-200">
                      <tr>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.srNo', 'SR.No')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.discharge', 'Discharge')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.patientName', 'Patient Name')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.bed', 'Bed')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.admission', 'Admission')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.condition', 'Condition')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-center text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.clearances', 'Clearances')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-center text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.table.actions', 'Actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {filteredDischarges.map((d, idx) => {
                        const clearedCount = [d.pharmacy_cleared, d.billing_cleared, d.payment_cleared, d.doctor_approved].filter(Boolean).length;
                        const conditionLower = String(d.condition_on_discharge || '').toLowerCase();
                        const conditionColor = conditionLower === 'critical' ? 'bg-red-50 text-red-700 border-red-200' : conditionLower === 'stable' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : conditionLower === 'recovered' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-amber-50 text-amber-700 border-amber-200';
                        const patientName = resolveDischargePatientName(d as ActiveDischarge & Record<string, unknown>);
                        const bedLine = resolveDischargeBedLine(d as ActiveDischarge & Record<string, unknown>);
                        const conditionLabel = formatConditionLabel(d.condition_on_discharge);
                        return (
                          <tr key={d.id} className="hover:bg-neutral-50/70 transition-colors group">
                            <td className={`${DISCHARGE_TABLE_CELL} text-xs font-bold text-neutral-500`}>{idx + 1}</td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <ExpandableText
                                text={d.discharge_number}
                                maxLength={22}
                                className={`font-mono font-bold ${DISCHARGE_TEXT_CELL}`}
                                popoverTitle="Discharge number"
                              />
                              <div className="flex items-center gap-1 mt-1 flex-wrap">
                                <span className="text-[11px] text-neutral-400">{formatDate(d.created_at || d.discharge_date)}</span>
                                {d.gate_pass_number && <span className="inline-flex items-center gap-1 bg-green-50 text-green-700 border border-green-200 px-1.5 py-0.5 rounded text-[10px] font-bold"><BadgeCheck className="w-3 h-3" />{d.gate_pass_number}</span>}
                              </div>
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <ExpandableText
                                text={patientName}
                                maxLength={24}
                                className={DISCHARGE_TEXT_CELL}
                                popoverTitle="Patient name"
                              />
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <ExpandableText
                                text={bedLine}
                                maxLength={28}
                                className="text-xs font-medium text-neutral-900"
                                popoverTitle="Bed details"
                              />
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <div className="text-xs text-neutral-700">{formatDate(d.admission_date)}</div>
                              <div className="text-[11px] text-neutral-400">→ {formatDate(d.discharge_date)}</div>
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <div className="flex flex-col gap-1 min-w-[128px]">
                                <span className={`inline-flex w-fit px-2 py-0.5 rounded-full text-[10px] font-semibold border ${conditionColor}`}>
                                  {conditionLabel}
                                </span>
                                <div className="text-[11px] text-neutral-600 leading-snug">
                                  <span className="text-neutral-500">{t('dischargeClearancesPage.table.followUp', 'Follow up:')}</span>{' '}
                                  <span className="font-medium text-neutral-800">{d.follow_up_date ? formatDate(d.follow_up_date) : t('dischargeClearancesPage.table.notScheduled', 'Not scheduled')}</span>
                                </div>
                              </div>
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex items-center gap-1">
                                  <span title={d.pharmacy_cleared ? 'Pharmacy Cleared' : 'Pharmacy Pending'} className={`w-6 h-6 rounded-full flex items-center justify-center border text-[10px] ${d.pharmacy_cleared ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-neutral-400 border-neutral-200'}`}><Pill className="w-3 h-3" /></span>
                                  <span title={d.billing_cleared ? 'Billing Cleared' : 'Billing Pending'} className={`w-6 h-6 rounded-full flex items-center justify-center border text-[10px] ${d.billing_cleared ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-neutral-400 border-neutral-200'}`}><Receipt className="w-3 h-3" /></span>
                                  <span title={d.payment_cleared ? 'Payment Cleared' : 'Payment Pending'} className={`w-6 h-6 rounded-full flex items-center justify-center border text-[10px] ${d.payment_cleared ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-neutral-400 border-neutral-200'}`}><CreditCard className="w-3 h-3" /></span>
                                  <span title={d.doctor_approved ? 'Doctor Approved' : 'Doctor Pending'} className={`w-6 h-6 rounded-full flex items-center justify-center border text-[10px] ${d.doctor_approved ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white text-neutral-400 border-neutral-200'}`}><UserCheck className="w-3 h-3" /></span>
                                </div>
                                <span className="text-[11px] font-bold text-neutral-500">{clearedCount}/4</span>
                              </div>
                            </td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <div className="flex items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDischargeId(d.id);
                                    loadDischargeDetail(d.id);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-xs font-semibold shadow-sm"
                                >
                                  <Eye className="w-3.5 h-3.5" /> {t('dischargeClearancesPage.table.view', 'View')}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Final Bills Tab */}
        {selectedTab === 'bills' && (
          <div>
            <div className="mb-6 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wide mb-1">
                  {t('dischargeClearancesPage.finalBills.patientLabel', 'Patient')}
                </label>
                <select
                  value={finalBillQuery.patient_id}
                  onChange={(e) => setFinalBillQuery((prev) => ({ ...prev, patient_id: e.target.value }))}
                  className="min-w-[220px] max-w-[280px] px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">{t('dischargeClearancesPage.finalBills.allPatients', 'All Patients')}</option>
                  {finalBillPatientOptions.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wide mb-1">
                  {t('dischargeClearancesPage.finalBills.statusLabel', 'Status')}
                </label>
                <select
                  value={finalBillQuery.status}
                  onChange={(e) => setFinalBillQuery((prev) => ({ ...prev, status: e.target.value }))}
                  className="w-44 px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">{t('dischargeClearancesPage.finalBills.allStatus', 'All Status')}</option>
                  <option value="pending">{t('dischargeClearancesPage.finalBills.statusPending', 'Pending')}</option>
                  <option value="paid">{t('dischargeClearancesPage.finalBills.statusPaid', 'Paid')}</option>
                  <option value="partial">{t('dischargeClearancesPage.finalBills.statusPartial', 'Partial')}</option>
                  <option value="cancelled">{t('dischargeClearancesPage.finalBills.statusCancelled', 'Cancelled')}</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => fetchFinalBills()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-semibold"
              >
                {t('dischargeClearancesPage.finalBills.applyFilters', 'Apply Filters')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const cleared = { patient_id: '', status: 'all' };
                  setFinalBillQuery(cleared);
                  try {
                    const response = await getFinalBillsApi(buildFinalBillsParams(cleared));
                    const items = parseFinalBillsList(response.data);
                    setFinalBills(items);
                    setFinalBillPatientCatalog((prev) => mergeFinalBillPatientCatalog(items, prev));
                  } catch (error) {
                    showApiError(error, 'Failed to load final bills');
                  }
                }}
                className="px-4 py-2 border border-neutral-200 rounded-lg text-sm hover:bg-neutral-50 transition-colors font-medium"
              >
                {t('dischargeClearancesPage.finalBills.clear', 'Clear')}
              </button>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-neutral-600">{t('dischargeClearancesPage.loading.finalBills', 'Loading final bills...')}</p>
              </div>
            ) : finalBills.length === 0 ? (
              <div className="bg-white rounded-lg border border-neutral-200 p-12 text-center">
                <Receipt className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                <p className="text-neutral-600 font-medium">{t('dischargeClearancesPage.empty.noFinalBills', 'No Final Bills Found')}</p>
                <p className="text-neutral-500 text-sm mt-1">{t('dischargeClearancesPage.empty.noFinalBillsDesc', 'Try adjusting filters or generate a final bill from an active discharge.')}</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto min-w-0 table-scroll-safe">
                  <table className="w-full min-w-[1080px] table-auto">
                    <colgroup>
                      <col style={{ width: '3.5%' }} />
                      <col style={{ width: '13%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '8%' }} />
                      <col style={{ width: '9%' }} />
                      <col style={{ width: '9%' }} />
                      <col style={{ width: '9%' }} />
                      <col style={{ width: '9%' }} />
                      <col style={{ width: '8%' }} />
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '14%' }} />
                    </colgroup>
                    <thead className="bg-neutral-50 border-b border-neutral-200">
                      <tr>
                        <th className={`${FINAL_BILL_SR_CELL} text-[10px] font-bold text-neutral-500 uppercase tracking-wider`}>#</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.bill', 'Bill')}</th>
                        <th className={`${FINAL_BILL_PATIENT_CELL} text-left text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.patient', 'Patient')}</th>
                        <th className={`${FINAL_BILL_GROSS_CELL} text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.gross', 'Gross')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-right text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.discount', 'Discount')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-right text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.net', 'Net')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-right text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.advance', 'Advance')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-right text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.balance', 'Balance')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-right text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.refund', 'Refund')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-center text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.status', 'Status')}</th>
                        <th className={`${DISCHARGE_TABLE_CELL} text-center text-[11px] font-bold text-neutral-500 uppercase tracking-wider`}>{t('dischargeClearancesPage.finalBillsTable.action', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {finalBills.map((bill, idx) => {
                        const patientLabel =
                          cleanDisplayValue(bill.patient_name) ||
                          (isValidNumericId(bill.patient_id) ? `Patient #${bill.patient_id}` : '—');
                        const statusLabel = formatBillStatusLabel(bill.status);
                        const balance = bill.balance_amount ?? bill.balance ?? 0;
                        const discount = bill.discount_amount ?? bill.discount ?? 0;
                        return (
                          <tr key={`${bill.id}-${bill.bill_number}-${idx}`} className="hover:bg-neutral-50/70 transition-colors">
                            <td className={`${FINAL_BILL_SR_CELL} text-xs font-bold text-neutral-500 tabular-nums`}>{idx + 1}</td>
                            <td className={DISCHARGE_TABLE_CELL}>
                              <ExpandableText
                                text={bill.bill_number || '—'}
                                maxLength={16}
                                className={`font-mono font-bold ${DISCHARGE_TEXT_CELL}`}
                                popoverTitle="Bill number"
                              />
                              <div className="text-[11px] text-neutral-400 mt-0.5">{formatDate(bill.created_at)}</div>
                            </td>
                            <td className={FINAL_BILL_PATIENT_CELL}>
                              <ExpandableText
                                text={patientLabel}
                                maxLength={14}
                                className={DISCHARGE_TEXT_CELL}
                                popoverTitle="Patient"
                              />
                            </td>
                            <td className={`${FINAL_BILL_GROSS_CELL} text-xs font-medium text-neutral-900 tabular-nums`}>
                              {formatCurrency(bill.gross_total)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-right text-xs font-medium text-neutral-700 tabular-nums`}>
                              {formatCurrency(discount)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-right text-xs font-semibold text-neutral-900 tabular-nums`}>
                              {formatCurrency(bill.net_total)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-right text-xs font-medium text-neutral-700 tabular-nums`}>
                              {formatCurrency(bill.advance_adjusted)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-right text-xs font-semibold tabular-nums ${balance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                              {formatCurrency(balance)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-right text-xs font-medium text-neutral-700 tabular-nums`}>
                              {formatCurrency(bill.refund_amount ?? 0)}
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-center`}>
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${finalBillStatusClass(bill.status)}`}>
                                {statusLabel}
                              </span>
                            </td>
                            <td className={`${DISCHARGE_TABLE_CELL} text-center align-middle`}>
                              <div className="flex flex-col items-center gap-1.5 py-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleViewFinalBillFromList(bill)}
                                  disabled={viewBillLoadingDischargeId === bill.discharge_id}
                                  className="inline-flex items-center justify-center gap-1 w-full max-w-[118px] px-2.5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-[11px] font-semibold shadow-sm disabled:opacity-50"
                                >
                                  {viewBillLoadingDischargeId === bill.discharge_id ? (
                                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                  ) : (
                                    <Receipt className="w-3 h-3 shrink-0" />
                                  )}
                                  {t('dischargeClearancesPage.finalBillsTable.viewBill', 'View Bill')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleViewDischargeFromBill(bill)}
                                  disabled={viewDischargeLoadingId === bill.discharge_id}
                                  className="inline-flex items-center justify-center gap-1 w-full max-w-[118px] px-2.5 py-1.5 border border-neutral-300 bg-white text-neutral-800 rounded-lg hover:bg-neutral-50 transition-colors text-[11px] font-semibold disabled:opacity-50"
                                >
                                  {viewDischargeLoadingId === bill.discharge_id ? (
                                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                  ) : (
                                    <LogOut className="w-3 h-3 shrink-0" />
                                  )}
                                  {t('dischargeClearancesPage.finalBillsTable.viewDischarge', 'View Discharge')}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}


      </div>

      {/* Right Drawer - Discharge Detail */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          {drawerLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : discharge && clearance ? (
            <>
              <SheetHeader className="bg-neutral-50/70 border-b border-neutral-200">
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-lg font-black text-neutral-900 truncate">{discharge.discharge_number}</SheetTitle>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-800 truncate max-w-[260px]">{resolveDischargePatientName(discharge as any)}</span>
                    <StatusBadge status={discharge.discharge_status} />
                  </div>
                  <p className="text-xs text-neutral-500 mt-1 truncate">{resolveDischargeBedLine(discharge as any)} • {formatConditionLabel(discharge.condition_on_discharge)} {discharge.follow_up_date ? `• FU: ${formatDate(discharge.follow_up_date)}` : ''}</p>
                </div>
                <SheetCloseButton />
              </SheetHeader>

              <div className="space-y-6 py-6">
                {/* Patient Information */}
                <div className="bg-white rounded-xl border border-neutral-200 p-4">
                  <h3 className="font-bold text-neutral-900 mb-3 flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><CheckCheck className="w-4 h-4" /></span>
                    {t('dischargeClearancesPage.drawer.patientAdmissionTitle', 'Patient & Admission')}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.patientLabel', 'Patient:')}</span>
                      <span className="font-semibold text-neutral-900 text-right truncate max-w-[65%]">{resolveDischargePatientName(discharge as any) || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.appointmentLabel', 'Appointment:')}</span>
                      <span className="font-mono font-semibold text-blue-700 text-right">{`APT-${discharge.appointment_id}`}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.doctorLabel', 'Doctor:')}</span>
                      <span className="font-medium text-neutral-900 text-right truncate max-w-[65%]">{resolveDischargeDoctorName(discharge as any)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.bedLabel', 'Bed:')}</span>
                      <span className="font-medium text-neutral-900 text-right truncate max-w-[65%] text-xs">{resolveDischargeBedLine(discharge as any) || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.admissionLabel', 'Admission:')}</span>
                      <span className="font-medium text-neutral-900">{formatDate(discharge.admission_date)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.dischargeLabel', 'Discharge:')}</span>
                      <span className="font-medium text-neutral-900">{formatDate(discharge.discharge_date)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 shrink-0">{t('dischargeClearancesPage.drawer.followUpLabel', 'Follow-up:')}</span>
                      <span className="font-medium text-neutral-900">{discharge.follow_up_date ? formatDate(discharge.follow_up_date) : '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Clinical Information */}
                <div className="bg-neutral-50 rounded-lg p-4">
                  <h3 className="font-semibold text-neutral-900 mb-3">
                    {t('dischargeClearancesPage.drawer.clinicalInfoTitle', 'Clinical Information')}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.diagnosisAdmission', 'Diagnosis at Admission')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.diagnosis_at_admission}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.diagnosisDischarge', 'Diagnosis at Discharge')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.diagnosis_at_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.treatmentSummary', 'Treatment Summary')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.treatment_summary}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.conditionDischarge', 'Condition on Discharge')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.condition_on_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.postMedications', 'Post Medications')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.post_medications}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.homeCareInstructions', 'Home Care Instructions')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded">
                        {discharge.home_care_instructions}
                      </p>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.followUpDateLabel', 'Follow-up Date:')}</span>
                      <span className="font-medium text-neutral-900">
                        {formatDate(discharge.follow_up_date)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Discharge Overview from GET /discharge/{id} */}
                <div className="bg-neutral-50 rounded-lg p-4 border border-neutral-100">
                  <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-blue-600" /> {t('dischargeClearancesPage.drawer.dischargeOverviewTitle', 'Discharge Overview')}
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.dischargeNoLabel', 'Discharge No:')}</span>
                      <span className="font-mono font-medium text-neutral-900 truncate">{discharge.discharge_number}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.statusLabel', 'Status:')}</span>
                      <StatusBadge status={discharge.discharge_status} />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.gatePassLabel', 'Gate Pass:')}</span>
                      <span className="font-mono font-medium text-neutral-900">{discharge.gate_pass_number || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.createdLabel', 'Created:')}</span>
                      <span className="font-medium text-neutral-900">{formatDateTime(discharge.created_at)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.updatedLabel', 'Updated:')}</span>
                      <span className="font-medium text-neutral-900">{formatDateTime(discharge.updated_at)}</span>
                    </div>
                    <div>
                      <p className="text-neutral-600 mb-1">{t('dischargeClearancesPage.drawer.dischargeNotesTitle', 'Discharge Notes')}</p>
                      <p className="text-neutral-900 bg-white p-2 rounded border border-neutral-100 min-h-[36px]">{discharge.discharge_notes || '—'}</p>
                    </div>
                    {(discharge.pharmacy_notes || discharge.billing_notes || discharge.payment_notes) && (
                      <div className="pt-2 space-y-1">
                        {discharge.pharmacy_notes && <div className="text-xs"><span className="font-semibold text-neutral-700">Pharmacy:</span> <span className="text-neutral-600">{discharge.pharmacy_notes}</span></div>}
                        {discharge.billing_notes && <div className="text-xs"><span className="font-semibold text-neutral-700">Billing:</span> <span className="text-neutral-600">{discharge.billing_notes}</span></div>}
                        {discharge.payment_notes && <div className="text-xs"><span className="font-semibold text-neutral-700">Payment:</span> <span className="text-neutral-600">{discharge.payment_notes}</span></div>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Clearance Workflow */}
                <ClearanceWorkflow
                  clearance={clearance}
                  nextAction={dischargeNextAction}
                  currentStepId={workflowStepId}
                  billingSubStep={billingSubStep}
                  footerAction={
                    dischargeNextAction ? (
                      <DischargeWorkflowFooter
                        nextAction={dischargeNextAction}
                        pendingAction={pendingAction}
                        gatePass={gatePass}
                        onClearPharmacy={() => setClearPharmacyDlgOpen(true)}
                        onGenerateBill={() => setGenerateBillDlgOpen(true)}
                        onClearBilling={() => setClearBillingDlgOpen(true)}
                        onClearPayment={() => setClearPaymentDlgOpen(true)}
                        onApproveDischarge={() => setApproveDlgOpen(true)}
                        onDownloadGatePass={handleDownloadGatePass}
                        onPrintGatePass={handlePrintGatePass}
                      />
                    ) : null
                  }
                />

                {/* Final Bill */}
                {finalBill && (
                  <div className="bg-neutral-50 rounded-lg p-4">
                    <h3 className="font-semibold text-neutral-900 mb-3">
                      {t('dischargeClearancesPage.drawer.finalBillTitle', 'Final Bill')}
                    </h3>
                    {dischargeNextAction === 'generate_final_bill' && (
                      <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-1.5 mb-3">
                        {t('dischargeClearancesPage.drawer.requiredBeforeBilling', 'Required before billing clearance.')}
                      </p>
                    )}
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.billNumberLabel', 'Bill Number:')}</span>
                        <span className="font-medium text-neutral-900">
                          {finalBill.bill_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.grossTotalLabel', 'Gross Total:')}</span>
                        <span className="font-medium text-neutral-900">
                          {formatCurrency(finalBill.gross_total)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.discountLabel', 'Discount:')}</span>
                        <span className="font-medium text-neutral-900">
                          {formatCurrency(
                            finalBill.discount_amount ?? finalBill.discount
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.netTotalLabel', 'Net Total:')}</span>
                        <span className="font-medium text-neutral-900">
                          {formatCurrency(finalBill.net_total)}
                        </span>
                      </div>
                      <div className="border-t border-neutral-300 pt-2">
                        <div className="flex justify-between">
                          <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.balanceAmountLabel', 'Balance Amount:')}</span>
                          <span className="font-bold text-neutral-900">
                            {formatCurrency(finalBill.balance_amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Gate Pass */}
                {showGatePassCard && gatePass && (
                  <div className="border-2 border-green-500 rounded-lg p-4 bg-green-50">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <h3 className="font-semibold text-neutral-900">{t('dischargeClearancesPage.drawer.gatePassTitle', 'Gate Pass')}</h3>
                    </div>
                    <div className="space-y-2 text-sm bg-white p-3 rounded">
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.gatePassNoLabel', 'Gate Pass #:')}</span>
                        <span className="font-medium text-neutral-900">
                          {gatePass.gate_pass_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.patientCardLabel', 'Patient:')}</span>
                        <span className="font-medium text-neutral-900">
                          {gatePass.patient_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.wardLabel', 'Ward:')}</span>
                        <span className="font-medium text-neutral-900">
                          {gatePass.ward_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.bedCardLabel', 'Bed:')}</span>
                        <span className="font-medium text-neutral-900">
                          {gatePass.bed_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600">{t('dischargeClearancesPage.drawer.paymentStatusLabel', 'Payment Status:')}</span>
                        <span className="font-medium text-green-600">
                          {gatePass.payment_status}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Initiate Discharge - Right Drawer like other pages */}
      <Sheet open={initiateDischargeDlgOpen} onOpenChange={(open) => {
        setInitiateDischargeDlgOpen(open);
        if (!open) { setInitiateFormErrors({}); setShowPatientDropdown(false); }
        else fetchInitiateMeta();
      }}>
        <SheetContent className="w-full sm:max-w-lg lg:max-w-xl flex flex-col p-0">
          <SheetHeader>
            <div>
              <SheetTitle>{t('dischargeClearancesPage.dialogs.initiateTitle', 'Initiate Discharge')}</SheetTitle>
              <SheetDescription>{t('dischargeClearancesPage.dialogs.initiateDesc', 'Create a new discharge record for a patient')}</SheetDescription>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.patientName', 'Patient Name')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPatientSearch(v);
                      setShowPatientDropdown(true);
                      if (!v.trim()) {
                        setSelectedPatientName('');
                        setSelectedAppointmentDisplay('');
                        setSelectedBedDetail(null);
                        setInitiateForm((p) => ({ ...p, patient_id: 0, appointment_id: 0, bed_id: 0 }));
                      }
                      if (initiateFormErrors.patient_id) setInitiateFormErrors((p) => { const n = { ...p }; delete n.patient_id; return n; });
                    }}
                    onFocus={() => { setShowPatientDropdown(true); if (initiatePatients.length === 0) fetchInitiateMeta(); }}
                    onBlur={() => setTimeout(() => setShowPatientDropdown(false), 200)}
                    placeholder={t('dischargeClearancesPage.dialogs.searchPatient', 'Search by name, code, phone...')}
                    className={`w-full pl-9 pr-8 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.patient_id ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                  />
                  {selectedPatientName && patientSearch === selectedPatientName && (
                    <button type="button" onClick={() => { setPatientSearch(''); setSelectedPatientName(''); setSelectedAppointmentDisplay(''); setSelectedBedDetail(null); setInitiateForm((p) => ({ ...p, patient_id: 0, appointment_id: 0, bed_id: 0 })); setShowPatientDropdown(false); }} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-600">
                      <XCircle className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {showPatientDropdown && (
                  <div className="absolute z-20 mt-1 w-full bg-white border border-neutral-200 rounded-lg shadow-xl max-h-72 overflow-y-auto">
                    <div className="sticky top-0 bg-neutral-50 px-3 py-1.5 border-b border-neutral-200 flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-wider text-neutral-600 uppercase">{t('dischargeClearancesPage.dialogs.admittedPatients', 'Admitted Patients ({{count}})', { count: admittedPatients.length })}</span>
                      <span className="text-[11px] text-neutral-400">{filteredInitiatePatients.length} {t('dischargeClearancesPage.dialogs.shown', 'shown')}</span>
                    </div>
                    {filteredInitiatePatients.length === 0 ? (
                      <div className="px-3 py-8 text-center">
                        <p className="text-sm font-medium text-neutral-600">{t('dischargeClearancesPage.dialogs.noAdmittedPatients', 'No admitted patients found')}</p>
                        <p className="text-xs text-neutral-400 mt-1">{t('dischargeClearancesPage.dialogs.admittedHint1', 'Only patients currently admitted (occupying a bed) are listed.')}</p>
                        <p className="text-xs text-neutral-400">{initiatePatients.length === 0 ? t('dischargeClearancesPage.loading.patients', 'Loading patients...') : bedFloors.length === 0 ? t('dischargeClearancesPage.loading.beds', 'Loading beds...') : t('dischargeClearancesPage.dialogs.admittedHint2', 'Assign patient to bed first.')}</p>
                      </div>
                    ) : (
                      filteredInitiatePatients.slice(0, 30).map((p: any) => {
                        const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.patient_code || `Patient #${p.id}`;
                        const selected = initiateForm.patient_id === Number(p.id);
                        return (
                          <button key={p.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => handleInitiatePatientSelect(p)} className={`w-full text-left px-3 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-2 border-b border-neutral-50 last:border-0 ${selected ? 'bg-blue-50/70' : ''}`}>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-neutral-900 truncate">{name}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
              {initiateFormErrors.patient_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.patient_id}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('dischargeClearancesPage.dialogs.appointment', 'Appointment')} <span className="text-red-500">*</span> <span className="text-[11px] text-neutral-400 font-normal">{t('dischargeClearancesPage.dialogs.autoFilled', '(auto-filled)')}</span>
                </label>
                <div className={`w-full px-3 py-2 border rounded-lg text-sm min-h-[38px] flex items-center ${initiateFormErrors.appointment_id ? 'border-red-500 bg-red-50/30' : selectedAppointmentDisplay ? 'border-blue-200 bg-blue-50/40 text-blue-900' : 'border-neutral-300 bg-neutral-50 text-neutral-400'}`}>
                  <span className={`truncate font-mono font-semibold ${selectedAppointmentDisplay ? 'text-blue-900' : ''}`}>{selectedAppointmentDisplay || t('dischargeClearancesPage.dialogs.selectPatientFirst', '— Select patient first')}</span>
                </div>
                {initiateFormErrors.appointment_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.appointment_id}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('dischargeClearancesPage.dialogs.bedDetails', 'Bed Details')} <span className="text-red-500">*</span> <span className="text-[11px] text-neutral-400 font-normal">{t('dischargeClearancesPage.dialogs.autoFilled', '(auto-filled)')}</span>
                </label>
                <div className={`w-full px-3 py-2 border rounded-lg text-sm min-h-[38px] flex flex-col justify-center ${initiateFormErrors.bed_id ? 'border-red-500 bg-red-50/30' : selectedBedDetail ? 'border-emerald-200 bg-emerald-50/40' : 'border-neutral-300 bg-neutral-50 text-neutral-400'}`}>
                  {selectedBedDetail ? (
                    <div className="space-y-0.5">
                      <div className="font-bold text-emerald-900 truncate text-xs">{selectedBedDetail.floor}</div>
                      <div className="font-medium text-neutral-800 truncate text-xs">{selectedBedDetail.room}</div>
                      <div className="font-mono font-semibold text-blue-700 truncate text-xs">{selectedBedDetail.bed} • ID: {initiateForm.bed_id}</div>
                    </div>
                  ) : (
                    <span className="text-sm text-neutral-400">{t('dischargeClearancesPage.dialogs.selectPatientAutoFill', '— Select patient to auto-fill')}</span>
                  )}
                </div>
                {initiateFormErrors.bed_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.bed_id}</p>}
                {!selectedBedDetail && initiateForm.bed_id > 0 && <p className="text-xs text-neutral-500 mt-1">Bed ID: {initiateForm.bed_id}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.diagnosisAtDischarge', 'Diagnosis at Discharge')} <span className="text-red-500">*</span>
              </label>
              <textarea
                value={initiateForm.diagnosis_at_discharge}
                onChange={(e) => {
                  setInitiateForm({ ...initiateForm, diagnosis_at_discharge: e.target.value });
                  if (initiateFormErrors.diagnosis_at_discharge) setInitiateFormErrors((p) => { const n = { ...p }; delete n.diagnosis_at_discharge; return n; });
                }}
                rows={2}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.diagnosis_at_discharge ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                placeholder={t('dischargeClearancesPage.dialogs.enterDiagnosis', 'Enter diagnosis at discharge')}
              />
              {initiateFormErrors.diagnosis_at_discharge && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.diagnosis_at_discharge}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.treatmentSummary', 'Treatment Summary')} <span className="text-red-500">*</span>
              </label>
              <textarea
                value={initiateForm.treatment_summary}
                onChange={(e) => {
                  setInitiateForm({ ...initiateForm, treatment_summary: e.target.value });
                  if (initiateFormErrors.treatment_summary) setInitiateFormErrors((p) => { const n = { ...p }; delete n.treatment_summary; return n; });
                }}
                rows={2}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.treatment_summary ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                placeholder={t('dischargeClearancesPage.dialogs.briefSummary', 'Brief treatment summary')}
              />
              {initiateFormErrors.treatment_summary && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.treatment_summary}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('dischargeClearancesPage.dialogs.conditionOnDischarge', 'Condition on Discharge')} <span className="text-red-500">*</span>
                </label>
                <select
                  value={initiateForm.condition_on_discharge}
                  onChange={(e) => {
                    setInitiateForm({ ...initiateForm, condition_on_discharge: e.target.value as any });
                    if (initiateFormErrors.condition_on_discharge) setInitiateFormErrors((p) => { const n = { ...p }; delete n.condition_on_discharge; return n; });
                  }}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.condition_on_discharge ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                >
                  <option value="Stable">{t('dischargeClearancesPage.conditions.stable', 'Stable')}</option>
                  <option value="Improved">{t('dischargeClearancesPage.conditions.improved', 'Improved')}</option>
                  <option value="Recovered">{t('dischargeClearancesPage.conditions.recovered', 'Recovered')}</option>
                  <option value="Critical">{t('dischargeClearancesPage.conditions.critical', 'Critical')}</option>
                  <option value="Referred">{t('dischargeClearancesPage.conditions.referred', 'Referred')}</option>
                </select>
                {initiateFormErrors.condition_on_discharge && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.condition_on_discharge}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('dischargeClearancesPage.dialogs.followUpDate', 'Follow-up Date')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={initiateForm.follow_up_date}
                  onChange={(e) => {
                    setInitiateForm({ ...initiateForm, follow_up_date: e.target.value });
                    if (initiateFormErrors.follow_up_date) setInitiateFormErrors((p) => { const n = { ...p }; delete n.follow_up_date; return n; });
                  }}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.follow_up_date ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                />
                {initiateFormErrors.follow_up_date && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.follow_up_date}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.postMedications', 'Post Medications')}
              </label>
              <textarea
                value={initiateForm.post_medications}
                onChange={(e) => setInitiateForm({ ...initiateForm, post_medications: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.listPostMedications', 'List post-discharge medications')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.homeCareInstructions', 'Home Care Instructions')}
              </label>
              <textarea
                value={initiateForm.home_care_instructions}
                onChange={(e) => setInitiateForm({ ...initiateForm, home_care_instructions: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.instructionsHomeCare', 'Instructions for home care')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.dischargeNotes', 'Discharge Notes')}
              </label>
              <textarea
                value={initiateForm.discharge_notes}
                onChange={(e) => setInitiateForm({ ...initiateForm, discharge_notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.additionalNotes', 'Additional discharge notes')}
              />
            </div>
          </SheetBody>
          <SheetFooter>
            <button
              onClick={() => {
                setInitiateDischargeDlgOpen(false);
                setInitiateFormErrors({});
                setShowPatientDropdown(false);
              }}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium text-sm w-full sm:w-auto"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleInitiateDischarge}
              disabled={pendingAction === 'initiate'}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center justify-center gap-2 text-sm w-full sm:w-auto"
            >
              {pendingAction === 'initiate' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('dischargeClearancesPage.dialogs.initiateSubmit', 'Initiate Discharge')}
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Clear Pharmacy Dialog */}
      <Dialog open={clearPharmacyDlgOpen} onOpenChange={setClearPharmacyDlgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmPharmacyClearance', 'Confirm Pharmacy Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.pharmacyVerifyDesc', 'Pharmacist verifies returned/unbilled medications')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={pharmacyNotes}
                onChange={(e) => setPharmacyNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addClearanceNotes', 'Add clearance notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPharmacyDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearPharmacy}
              disabled={pendingAction === 'pharmacy'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'pharmacy' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearPharmacy', 'Clear Pharmacy')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generate Final Bill Dialog */}
      <Dialog
        open={generateBillDlgOpen}
        onOpenChange={setGenerateBillDlgOpen}
      >
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.generateFinalBillTitle', 'Generate Final Bill')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.generateFinalBillDesc', 'Create and process the final patient bill')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.discountAmount', 'Discount Amount')}
              </label>
              <input
                type="number"
                value={billForm.discount_amount}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    discount_amount: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.additionalDoctorVisits', 'Additional Doctor Visits')}
              </label>
              <input
                type="number"
                value={billForm.additional_doctor_visits}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    additional_doctor_visits: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.gstRate', 'GST Rate (%)')}
              </label>
              <input
                type="number"
                value={billForm.gst_rate}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    gst_rate: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="priorOpd"
                checked={billForm.include_prior_opd_balance}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    include_prior_opd_balance: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded border-neutral-300"
              />
              <label htmlFor="priorOpd" className="text-sm text-neutral-700">
                {t('dischargeClearancesPage.dialogs.includePriorOpd', 'Include Prior OPD Balance')}
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                {t('dischargeClearancesPage.dialogs.procedureCharges', 'Procedure Charges')}
              </label>
              <div className="space-y-2">
                {billForm.procedure_charges.map((charge, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={charge.description}
                      onChange={(e) => {
                        const updated = [...billForm.procedure_charges];
                        updated[idx].description = e.target.value;
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      placeholder={t('dischargeClearancesPage.dialogs.chargeDescription', 'Description')}
                      className="flex-1 px-2 py-1 border border-neutral-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="number"
                      value={charge.amount}
                      onChange={(e) => {
                        const updated = [...billForm.procedure_charges];
                        updated[idx].amount = Number(e.target.value);
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      placeholder={t('dischargeClearancesPage.dialogs.chargeAmount', 'Amount')}
                      className="w-20 px-2 py-1 border border-neutral-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={() => {
                        const updated = billForm.procedure_charges.filter(
                          (_, i) => i !== idx
                        );
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      className="px-2 py-1 text-red-600 hover:bg-red-50 rounded text-sm"
                    >
                      {t('dischargeClearancesPage.dialogs.removeCharge', 'Remove')}
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() =>
                  setBillForm({
                    ...billForm,
                    procedure_charges: [
                      ...billForm.procedure_charges,
                      { id: undefined, description: '', amount: 0 },
                    ],
                  })
                }
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                {t('dischargeClearancesPage.dialogs.addProcedureCharge', '+ Add Procedure Charge')}
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={billForm.notes}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    notes: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setGenerateBillDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleGenerateBill}
              disabled={pendingAction === 'bill'}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'bill' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.generateBillSubmit', 'Generate Bill')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Billing Dialog */}
      <Dialog
        open={clearBillingDlgOpen}
        onOpenChange={setClearBillingDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmBillingClearance', 'Confirm Billing Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.billingVerifyDesc', 'Verify billing details and confirm clearance')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.billingNotes', 'Billing Notes')}
              </label>
              <textarea
                value={billingNotes}
                onChange={(e) => setBillingNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addClearanceNotes', 'Add clearance notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearBillingDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearBilling}
              disabled={pendingAction === 'billing'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'billing' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearBilling', 'Clear Billing')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Payment Dialog */}
      <Dialog
        open={clearPaymentDlgOpen}
        onOpenChange={setClearPaymentDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmPaymentClearance', 'Confirm Payment Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.paymentVerifyDesc', 'Record payment details and confirm clearance')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.paymentMethod', 'Payment Method')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as any)
                }
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cash">{t('dischargeClearancesPage.paymentMethods.cash', 'Cash')}</option>
                <option value="card">{t('dischargeClearancesPage.paymentMethods.card', 'Card')}</option>
                <option value="upi">{t('dischargeClearancesPage.paymentMethods.upi', 'UPI')}</option>
                <option value="bank_transfer">{t('dischargeClearancesPage.paymentMethods.bankTransfer', 'Bank Transfer')}</option>
                <option value="other">{t('dischargeClearancesPage.paymentMethods.other', 'Other')}</option>
              </select>
            </div>

            {paymentMethod !== 'cash' && (
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  {t('dischargeClearancesPage.dialogs.transactionRef', 'Transaction Reference *')}
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={t('dischargeClearancesPage.dialogs.enterTransactionId', 'Enter transaction ID/reference')}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addPaymentNotes', 'Add payment notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPaymentDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearPayment}
              disabled={pendingAction === 'payment'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'payment' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearPayment', 'Clear Payment')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve Discharge Dialog */}
      <Dialog open={approveDlgOpen} onOpenChange={setApproveDlgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.approveDischargeTitle', 'Approve Final Discharge')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.approveDischargeDesc', 'All required clearances are complete. Approving this discharge will mark the patient as discharged and generate the gate pass.')}
            </DialogDescription>
          </DialogHeader>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800">
                {t('dischargeClearancesPage.dialogs.approveDischargeWarn', 'Once approved, this discharge will be finalized according to the hospital workflow.')}
              </p>
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setApproveDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleApproveDischarge}
              disabled={pendingAction === 'approve'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'approve' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.approveDischarge', 'Approve Discharge')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Final Bill Dialog */}
      <Dialog
        open={viewBillDlgOpen}
        onOpenChange={(open) => {
          setViewBillDlgOpen(open);
          if (!open) {
            setViewedFinalBill(null);
            setViewBillPatientLabel('');
          }
        }}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.finalBillDetailsTitle', 'Final Bill Details')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.finalBillDetailsDesc', 'IPD final bill with charge breakdown for this discharge.')}
            </DialogDescription>
          </DialogHeader>
          {viewBillLoading ? (
            <div className="py-12 flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm text-neutral-600">{t('dischargeClearancesPage.loading.bill', 'Loading bill…')}</p>
            </div>
          ) : viewedFinalBill ? (
            <FinalBillDetailView bill={viewedFinalBill} patientLabel={viewBillPatientLabel} />
          ) : (
            <p className="text-sm text-neutral-500 py-4">{t('dischargeClearancesPage.dialogs.noBillData', 'No bill data available.')}</p>
          )}
          <div className="flex justify-end mt-4 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={() => setViewBillDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors font-medium text-sm"
            >
              {t('dischargeClearancesPage.dialogs.close', 'Close')}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
};

export { DischargeClearancesPage };
export default DischargeClearancesPage;
