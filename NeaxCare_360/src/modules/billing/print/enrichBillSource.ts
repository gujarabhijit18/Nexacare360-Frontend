import { getAppointmentByIdApi, getDoctorByIdApi, getPatientByIdApi } from '@/api/api';
import type { BillPreviewSource } from './BillPreviewDialog';

type DataRecord = Record<string, unknown>;

const patientCache = new Map<string, DataRecord>();
const appointmentCache = new Map<string, DataRecord>();
const doctorCache = new Map<string, DataRecord>();

function asRecord(value: unknown): DataRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as DataRecord;
}

function unwrapPayload(res: unknown): DataRecord | null {
  const root = asRecord(res);
  if (!root) return null;
  const outerData = asRecord(root.data);
  return asRecord(outerData?.data) ?? outerData ?? root;
}

function isNumericId(val: unknown): val is string | number {
  if (typeof val === 'number') return Number.isFinite(val) && val > 0;
  if (typeof val === 'string') return /^\d+$/.test(val.trim());
  return false;
}

function patientHasFullDetails(patient: DataRecord | null): boolean {
  if (!patient) return false;
  const hasDemographics = Boolean(patient.gender || patient.dob || patient.date_of_birth || patient.age);
  const hasContactOrAddress = Boolean(patient.email || patient.address || patient.city || patient.pincode);
  return hasDemographics && hasContactOrAddress;
}

function doctorHasFullDetails(doctor: DataRecord | null): boolean {
  if (!doctor) return false;
  return Boolean(
    (doctor.first_name || doctor.name || doctor.full_name) &&
      (doctor.specialization || doctor.qualification || doctor.license_number),
  );
}

/**
 * Enriches an existing invoice/bill source with full patient, appointment, and doctor
 * records from existing APIs so printed/downloaded invoices preserve all clinical details.
 */
export async function enrichBillPreviewSource(source: BillPreviewSource): Promise<BillPreviewSource> {
  const bill = asRecord(source.bill) ?? {};
  let patient = asRecord(source.patient) ?? asRecord(bill.patient);
  let appointment = asRecord(source.appointment) ?? asRecord(bill.appointment);
  let doctor = asRecord(source.doctor) ?? asRecord(appointment?.doctor) ?? asRecord(bill.doctor);

  const patientId = bill.patient_id ?? bill.patientId ?? patient?.id ?? patient?.patient_id;
  const appointmentId = bill.appointment_id ?? bill.appointmentId ?? appointment?.id ?? appointment?.appointment_id;

  const patientPromise =
    isNumericId(patientId) && !patientHasFullDetails(patient)
      ? (async () => {
          const key = String(patientId);
          const cached = patientCache.get(key);
          if (cached) return cached;
          const res = await getPatientByIdApi(patientId).catch(() => null);
          const data = unwrapPayload(res);
          if (data) patientCache.set(key, data);
          return data;
        })()
      : Promise.resolve(null);

  const appointmentPromise =
    isNumericId(appointmentId) && (!appointment || !appointment.appointment_date || !appointment.doctor_id)
      ? (async () => {
          const key = String(appointmentId);
          const cached = appointmentCache.get(key);
          if (cached) return cached;
          const res = await getAppointmentByIdApi(appointmentId).catch(() => null);
          const data = unwrapPayload(res);
          if (data) appointmentCache.set(key, data);
          return data;
        })()
      : Promise.resolve(null);

  const [fetchedPatient, fetchedAppointment] = await Promise.all([patientPromise, appointmentPromise]);

  if (fetchedPatient) {
    patient = { ...(patient ?? {}), ...fetchedPatient };
  }
  if (fetchedAppointment) {
    appointment = { ...(appointment ?? {}), ...fetchedAppointment };
    const nestedDoctor = asRecord(fetchedAppointment.doctor);
    if (!doctor && nestedDoctor) {
      doctor = nestedDoctor;
    }
  }

  const doctorId =
    bill.doctor_id ??
    bill.doctorId ??
    appointment?.doctor_id ??
    appointment?.doctorId ??
    doctor?.id;

  if (isNumericId(doctorId) && !doctorHasFullDetails(doctor)) {
    const key = String(doctorId);
    let fetchedDoctor: DataRecord | null = doctorCache.get(key) ?? null;
    if (!fetchedDoctor) {
      const res = await getDoctorByIdApi(doctorId).catch(() => null);
      fetchedDoctor = unwrapPayload(res);
      if (fetchedDoctor) doctorCache.set(key, fetchedDoctor);
    }
    if (fetchedDoctor) {
      doctor = { ...(doctor ?? {}), ...fetchedDoctor };
    }
  }

  return {
    bill,
    patient: patient ?? undefined,
    appointment: appointment ?? undefined,
    doctor: doctor ?? undefined,
  };
}
