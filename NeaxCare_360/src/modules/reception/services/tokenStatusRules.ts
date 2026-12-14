export type TokenStatus =
  | 'Pending'
  | 'Waiting'
  | 'Scheduled'
  | 'Called'
  | 'Checked In'
  | 'In Consultation'
  | 'Confirmed'
  | 'Checked Out'
  | 'Completed'
  | 'Cancelled'
  | 'No Show';

export interface JourneyStep {
  label: string;
  isDone: boolean;
}

export interface DeriveAppointmentStatusInput {
  appointmentStatus?: string | null;
  queueStatus?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  notes?: string | null;
  localCheckedOut?: boolean;
  localTokenCompleted?: boolean;
  localAppointmentCompleted?: boolean;
  localCheckedIn?: boolean;
}

export function normalizeStatusToken(raw?: string | null): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapExplicitStatus(norm: string): TokenStatus | null {
  if (!norm) return null;
  if (norm === 'cancelled' || norm === 'canceled') return 'Cancelled';
  if (norm === 'completed' || norm === 'done' || norm === 'finished' || norm === 'paid' || norm === 'success') {
    return 'Completed';
  }
  if (norm === 'checked out') return 'Checked Out';
  if (norm === 'in consultation' || norm === 'in progress') return 'In Consultation';
  if (norm === 'checked in') return 'Checked In';
  if (norm === 'called' || norm === 'calling') return 'Called';
  if (norm === 'confirmed' || norm === 'confirm') return 'Confirmed';
  if (norm === 'waiting' || norm === 'queued') return 'Waiting';
  if (norm === 'no show') return 'No Show';
  if (norm === 'pending' || norm === 'scheduled' || norm === 'booked' || norm === 'arrived') return 'Pending';
  return null;
}

/**
 * Derives the canonical appointment status cleanly:
 * Explicit backend `appointmentStatus` always takes priority over `queueStatus`
 * so `appointment_status: "Checked-Out"` + `queue_status: "COMPLETED"` resolves
 * to `'Checked Out'` instead of falsely showing `'Completed'`.
 */
export function deriveAppointmentStatus(input: DeriveAppointmentStatusInput): TokenStatus {
  const apptNorm = normalizeStatusToken(input.appointmentStatus);
  const queueNorm = normalizeStatusToken(input.queueStatus);
  const notesLower = String(input.notes ?? '').toLowerCase().trim();

  const explicitAppt = mapExplicitStatus(apptNorm);
  const explicitQueue = mapExplicitStatus(queueNorm);

  const hasCheckOutMeta =
    Boolean(input.checkOutTime) ||
    notesLower.includes('checked out') ||
    notesLower.includes('visit_status:checked out');
  const hasCheckInMeta = Boolean(input.checkInTime);

  // If the backend gave an explicit appointment_status, trust it first.
  if (explicitAppt) {
    if (explicitAppt === 'Checked Out') {
      return input.localAppointmentCompleted ? 'Completed' : 'Checked Out';
    }
    if (explicitAppt === 'Cancelled' || explicitAppt === 'Completed') {
      return explicitAppt;
    }
    // Upgrade pre-checkout statuses only if actual checkout timestamp/override is recorded
    if (
      (explicitAppt === 'Confirmed' || explicitAppt === 'Checked In' || explicitAppt === 'In Consultation') &&
      (hasCheckOutMeta || input.localCheckedOut)
    ) {
      return 'Checked Out';
    }
    return explicitAppt;
  }

  // No explicit appointment_status: infer from checkout metadata / local flags / queue_status
  if (explicitQueue === 'Cancelled') return 'Cancelled';
  if (hasCheckOutMeta || input.localCheckedOut || explicitQueue === 'Checked Out') {
    return 'Checked Out';
  }
  if (explicitQueue === 'Completed' || input.localTokenCompleted) {
    return 'Completed';
  }
  if (explicitQueue) return explicitQueue;
  if (hasCheckInMeta || input.localCheckedIn) return 'Checked In';

  return 'Pending';
}

export function getAppointmentJourneySteps(
  status?: string | null,
  opts?: { checkInTime?: string | null; checkOutTime?: string | null }
): JourneyStep[] {
  const norm = normalizeStatusToken(status);

  const isCompleted =
    norm === 'completed' || norm === 'done' || norm === 'finished';
  const isCheckedOut =
    isCompleted || norm === 'checked out' || Boolean(opts?.checkOutTime);
  const isCheckedIn =
    isCheckedOut ||
    norm === 'checked in' ||
    norm === 'in consultation' ||
    norm === 'in progress' ||
    Boolean(opts?.checkInTime);
  const isConfirmed =
    isCheckedIn || norm === 'confirmed' || norm === 'confirm';

  return [
    { label: 'Confirmed', isDone: isConfirmed },
    { label: 'Check-In', isDone: isCheckedIn },
    { label: 'Check-Out', isDone: isCheckedOut },
    { label: 'Complete', isDone: isCompleted },
  ];
}
