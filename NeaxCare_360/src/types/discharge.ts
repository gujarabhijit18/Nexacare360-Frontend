export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ActiveDischarge {
  id: number;
  discharge_number: string;
  appointment_id: number;
  patient_id: number;
  doctor_id: number;
  bed_id: number;
  admission_date: string;
  discharge_date: string;
  diagnosis_at_admission: string;
  diagnosis_at_discharge: string;
  treatment_summary: string;
  condition_on_discharge: string;
  post_medications: string;
  home_care_instructions: string;
  follow_up_date: string;
  pharmacy_cleared: boolean;
  pharmacy_cleared_at: string | null;
  pharmacy_notes: string | null;
  billing_cleared: boolean;
  billing_cleared_at: string | null;
  billing_id: number | null;
  final_bill_id: number | null;
  billing_notes: string | null;
  payment_cleared: boolean;
  payment_cleared_at: string | null;
  payment_notes: string | null;
  doctor_approved: boolean;
  doctor_approved_at: string | null;
  discharge_status: string;
  gate_pass_number: string | null;
  discharge_notes: string;
  created_at: string;
  updated_at: string;
}

/** Live GET /discharge/active wraps rows in `discharges` and puts pending counts in `data`. */
export interface ActiveDischargesListPayload {
  pharmacy_pending?: number;
  billing_pending?: number;
  payment_pending?: number;
  doctor_approval_pending?: number;
  discharges?: ActiveDischarge[];
  items?: ActiveDischarge[];
  data?: ActiveDischarge[] | ActiveDischargesListPayload;
}

export type ActiveDischargesApiResponse = ApiResponse<
  ActiveDischarge[] | ActiveDischargesListPayload
> & {
  discharges?: ActiveDischarge[];
};

export interface ClearanceStatus {
  pharmacy_cleared: boolean;
  pharmacy_cleared_at: string | null;
  billing_cleared: boolean;
  billing_cleared_at: string | null;
  billing_id: number | null;
  final_bill_id: number | null;
  payment_cleared: boolean;
  payment_cleared_at: string | null;
  doctor_approved: boolean;
  doctor_approved_at: string | null;
  ready_for_discharge: boolean;
  discharge_status: string;
}

export interface FinalBillCharge {
  description: string;
  amount: number;
  item_type?: string;
  quantity?: number;
  unit_price?: number;
}

export interface FinalBill {
  id: number;
  discharge_id: number;
  bill_number: string;
  patient_id?: number;
  appointment_id?: number;
  doctor_id?: number;
  bed_id?: number | null;
  gross_total: number;
  discount: number;
  discount_amount?: number;
  discount_reason?: string;
  tax: number;
  tax_rate?: number;
  tax_amount?: number;
  net_total: number;
  advance_adjusted: number;
  balance_amount: number;
  refund_amount: number;
  payment_mode?: string;
  payment_status: string;
  status: string;
  notes?: string | null;
  settled_at?: string | null;
  settled_by?: number | null;
  created_at: string;
  updated_at?: string;
  bed_charges?: number;
  doctor_charges?: number;
  lab_charges?: number;
  radiology_charges?: number;
  pharmacy_charges?: number;
  procedure_charges?: number;
  prior_opd_charges?: number;
  items?: FinalBillCharge[];
}

export interface GatePass {
  gate_pass_number: string;
  discharge_number: string;
  patient_name: string;
  patient_code: string;
  admission_date: string;
  discharge_date: string;
  doctor_name: string;
  ward_name: string;
  bed_number: string;
  payment_status: string;
  authorized_by: string;
  issued_at: string;
}

export interface InitiateDischargePayload {
  patient_id: number;
  appointment_id: number;
  bed_id: number;
  diagnosis_at_discharge: string;
  treatment_summary: string;
  condition_on_discharge: 'Stable' | 'Improved' | 'Recovered' | 'Critical' | 'Referred';
  post_medications: string;
  home_care_instructions: string;
  follow_up_date: string;
  discharge_notes: string;
}

export interface ClearPharmacyPayload {
  notes: string;
}

export interface GenerateFinalBillPayload {
  bed_id: number;
  discount_amount: number;
  additional_doctor_visits: number;
  gst_rate: number;
  procedure_charges: Array<{ description: string; amount: number }>;
  include_prior_opd_balance: boolean;
  notes: string;
}

export interface ClearBillingPayload {
  notes: string;
}

export interface ClearPaymentPayload {
  payment_method: 'cash' | 'card' | 'upi' | 'bank_transfer' | 'other';
  transaction_ref: string;
  notes: string;
}

export interface FinalBillListItem {
  id: number;
  bill_number: string;
  discharge_id: number;
  patient_id: number;
  patient_name?: string;
  gross_total: number;
  discount?: number;
  discount_amount?: number;
  net_total: number;
  advance_adjusted: number;
  balance?: number;
  balance_amount?: number;
  refund_amount?: number;
  status: string;
  payment_status?: string;
  created_at: string;
}

/** Legacy paginated shape; API may also return `FinalBillListItem[]` directly in `data`. */
export interface FinalBillListResponse {
  items: FinalBillListItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export type FinalBillsApiData = FinalBillListItem[] | FinalBillListResponse;

export interface FinalBillsParams {
  skip?: number;
  limit?: number;
  patient_id?: number | null;
  status?: string | null;
}

export interface ProcedureCharge {
  id?: string;
  description: string;
  amount: number;
}
