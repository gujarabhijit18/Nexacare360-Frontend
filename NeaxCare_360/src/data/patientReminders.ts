export interface ReminderLog {
  id: string;
  patientName: string;
  doctorName: string;
  channel: 'SMS' | 'WhatsApp' | 'Voice Call';
  timeTrigger: '24 hours before' | '12 hours before' | '4 hours before' | '2 hours before' | '1 hour before';
  status: 'Sent' | 'Delivered' | 'Read' | 'Confirmed' | 'Rescheduled' | 'Cancelled' | 'Failed';
  messageBody: string;
  timestamp: string;
  callDuration?: string;
  callWaveform?: number[];
}

export const reminderSchedules = [
  '24 hours before',
  '12 hours before',
  '4 hours before',
  '2 hours before',
  '1 hour before',
  'Every 2 hours',
  'Every 4 hours'
];

export const initialReminderLogs: ReminderLog[] = [
  {
    id: 'REML-901',
    patientName: 'You (Patient Portal)',
    doctorName: 'Dr. Alexander Ross',
    channel: 'WhatsApp',
    timeTrigger: '24 hours before',
    status: 'Delivered',
    messageBody: 'Hello! Reminder: Your appointment with Dr. Alexander Ross is scheduled for May 26 at 11:00 AM. Please reply with: ✓ Confirm, ↺ Reschedule, or ✗ Cancel.',
    timestamp: '2026-05-24 10:30 AM'
  },
  {
    id: 'REML-902',
    patientName: 'You (Patient Portal)',
    doctorName: 'Dr. Sarah Taylor',
    channel: 'SMS',
    timeTrigger: '12 hours before',
    status: 'Confirmed',
    messageBody: 'NEXACARE ALERT: Hello Rahul. Reminder: Your appointment with Dr. Sarah Taylor is tomorrow at 3:00 PM. Thank you for confirming!',
    timestamp: '2026-05-17 08:00 PM'
  },
  {
    id: 'REML-903',
    patientName: 'You (Patient Portal)',
    doctorName: 'Dr. Lisa Park',
    channel: 'Voice Call',
    timeTrigger: '4 hours before',
    status: 'Cancelled',
    messageBody: 'Simulated AI Outbound Voice Call: Appointment with Dr. Lisa Park cancelled via DTMF key 3.',
    timestamp: '2026-05-10 09:00 AM',
    callDuration: '0m 42s',
    callWaveform: [5, 12, 28, 45, 12, 8, 30, 42, 15, 6, 22, 38, 10, 5, 2]
  }
];
