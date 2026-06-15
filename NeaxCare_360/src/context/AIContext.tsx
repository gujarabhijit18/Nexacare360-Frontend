import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useApp } from './AppContext';
import { Appointment } from '../data/appointments';
import { demoDoctors } from '../data/doctors';

export interface AIReminder {
  id: string;
  appointmentId: string;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  specialty: string;
  time: string;
  date: string;
  channel: 'SMS' | 'WhatsApp' | 'Voice Call' | 'Push Notification' | 'Email';
  status: 'Pending' | 'Processing' | 'Sent' | 'Delivered' | 'Failed' | 'Escalated' | 'Confirmed';
  retryCount: number;
  lastAttempt?: string;
  deliveryTime?: string;
  sentiment: 'satisfied' | 'neutral' | 'frustrated' | 'angry';
  timeTrigger: '24h' | '12h' | '1h' | 'followup' | 'emergency';
}

export interface AICallLog {
  id: string;
  reminderId: string;
  patientName: string;
  phone: string;
  time: string;
  status: 'Calling' | 'Connected' | 'Completed' | 'Failed' | 'Busy' | 'No Answer';
  dtmfInput?: number;
  transcription: string;
  sentiment: 'satisfied' | 'neutral' | 'frustrated' | 'angry';
  conversation: { sender: 'bot' | 'patient'; text: string; time: string }[];
}

export interface AIMessageLog {
  id: string;
  reminderId: string;
  type: 'SMS' | 'WhatsApp' | 'Email' | 'Push';
  patientName: string;
  recipient: string;
  content: string;
  status: 'Sent' | 'Delivered' | 'Read' | 'Failed';
  timestamp: string;
}

export interface AISentimentLog {
  id: string;
  patientName: string;
  score: number; // 0.0 to 1.0 (1.0 = positive/neutral, 0.0 = angry)
  label: 'satisfied' | 'neutral' | 'frustrated' | 'angry';
  text: string;
  timestamp: string;
}

export interface AIEscalationLog {
  id: string;
  patientName: string;
  reason: string;
  status: 'Pending' | 'Investigating' | 'Resolved';
  severity: 'medium' | 'high' | 'critical';
  assignedStaff: string;
  timestamp: string;
}

interface SymptomAnalysisResult {
  department: string;
  doctorName: string;
  specialty: string;
  urgency: 'Low' | 'Medium' | 'High' | 'Critical';
  urgencyScore: number; // percentage
  confidenceScore: number; // percentage
  languageDetected: string;
  suggestedSlots: string[];
}

interface LiveCallState {
  active: boolean;
  reminderId: string | null;
  patientName: string;
  phone: string;
  status: 'Calling' | 'Connected' | 'Keypad' | 'Completed' | 'Failed';
  transcription: string;
  conversation: { sender: 'bot' | 'patient'; text: string; time: string }[];
  dtmfLogs: string[];
  retryAttempts: number;
}

interface AIContextType {
  reminders: AIReminder[];
  callLogs: AICallLog[];
  messageLogs: AIMessageLog[];
  sentimentLogs: AISentimentLog[];
  escalationLogs: AIEscalationLog[];
  liveCall: LiveCallState;

  // Quick actions & services
  scheduleReminder: (appt: Appointment, channel: AIReminder['channel'], trigger: AIReminder['timeTrigger']) => void;
  sendReminder: (reminderId: string) => void;
  retryReminder: (reminderId: string) => void;
  escalateReminder: (reminderId: string, reason: string) => void;

  // Live Calling Simulation
  initiateCall: (reminderId: string) => void;
  submitDTMF: (digit: string) => void;
  speakToBot: (text: string) => void;
  hangUpCall: () => void;

  // WhatsApp / SMS actions
  sendWhatsAppMessage: (reminderId: string, template: string) => void;
  sendSMSMessage: (reminderId: string, template: string) => void;
  triggerWhatsAppResponse: (reminderId: string, action: 'confirm' | 'reschedule' | 'cancel') => void;

  // Appointment AI
  analyzeSymptoms: (symptoms: string) => Promise<SymptomAnalysisResult>;

  // Escalations
  createEscalation: (patientName: string, reason: string, severity: AIEscalationLog['severity']) => void;
  resolveEscalation: (id: string) => void;

  // Trigger system resets or updates
  addLiveReminderLog: (msg: string) => void;
  liveLogs: string[];
}

const AIContext = createContext<AIContextType | undefined>(undefined);

export const AIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { appointments, bookAppointment, updateAppointmentStatus, triggerEmergencyAlert } = useApp();
  const [liveLogs, setLiveLogs] = useState<string[]>(['AI Appointment reminder subsystem initialized.']);

  const addLiveReminderLog = useCallback((msg: string) => {
    setLiveLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 49)]);
  }, []);

  const runAfterStateUpdate = useCallback((callback: () => void) => {
    window.setTimeout(callback, 0);
  }, []);

  // Initial Seed Data for Reminders
  const [reminders, setReminders] = useState<AIReminder[]>(() => {
    return [
      {
        id: 'REM-001',
        appointmentId: 'APT-001',
        patientName: 'Clint Barton',
        patientPhone: '+1 (555) 012-3456',
        doctorName: 'Dr. Alexander Ross',
        specialty: 'Cardiology',
        time: '09:00 AM',
        date: '2026-05-23',
        channel: 'WhatsApp',
        status: 'Confirmed',
        retryCount: 0,
        lastAttempt: '2026-05-22 09:15 AM',
        deliveryTime: '2026-05-22 09:17 AM',
        sentiment: 'satisfied',
        timeTrigger: '24h'
      },
      {
        id: 'REM-002',
        appointmentId: 'APT-002',
        patientName: 'Bruce Banner',
        patientPhone: '+1 (555) 987-6543',
        doctorName: 'Dr. Sarah Vance',
        specialty: 'Emergency Medicine',
        time: '10:30 AM',
        date: '2026-05-23',
        channel: 'Voice Call',
        status: 'Delivered',
        retryCount: 0,
        lastAttempt: '2026-05-23 09:30 AM',
        deliveryTime: '2026-05-23 09:33 AM',
        sentiment: 'neutral',
        timeTrigger: '1h'
      },
      {
        id: 'REM-003',
        appointmentId: 'APT-003',
        patientName: 'Natasha Romanoff',
        patientPhone: '+1 (555) 456-7890',
        doctorName: 'Dr. Lisa Park',
        specialty: 'Neurology',
        time: '02:00 PM',
        date: '2026-05-23',
        channel: 'SMS',
        status: 'Failed',
        retryCount: 2,
        lastAttempt: '2026-05-23 11:00 AM',
        sentiment: 'frustrated',
        timeTrigger: '12h'
      },
      {
        id: 'REM-004',
        appointmentId: 'APT-004',
        patientName: 'Tony Stark',
        patientPhone: '+1 (555) 321-7654',
        doctorName: 'Dr. James Wilson',
        specialty: 'Orthopedics',
        time: '04:15 PM',
        date: '2026-05-23',
        channel: 'WhatsApp',
        status: 'Pending',
        retryCount: 0,
        sentiment: 'neutral',
        timeTrigger: '12h'
      },
      {
        id: 'REM-005',
        appointmentId: 'APT-005',
        patientName: 'Wanda Maximoff',
        patientPhone: '+1 (555) 789-0123',
        doctorName: 'Dr. Emily Chen',
        specialty: 'Pediatrics',
        time: '11:00 AM',
        date: '2026-05-24',
        channel: 'Email',
        status: 'Pending',
        retryCount: 0,
        sentiment: 'neutral',
        timeTrigger: '24h'
      },
      {
        id: 'REM-006',
        appointmentId: 'APT-006',
        patientName: 'Steve Rogers',
        patientPhone: '+1 (555) 555-1941',
        doctorName: 'Dr. Alexander Ross',
        specialty: 'Cardiology',
        time: '08:30 AM',
        date: '2026-05-23',
        channel: 'Voice Call',
        status: 'Escalated',
        retryCount: 3,
        lastAttempt: '2026-05-23 07:30 AM',
        sentiment: 'angry',
        timeTrigger: '1h'
      }
    ];
  });

  const [callLogs, setCallLogs] = useState<AICallLog[]>(() => {
    return [
      {
        id: 'CAL-101',
        reminderId: 'REM-002',
        patientName: 'Bruce Banner',
        phone: '+1 (555) 987-6543',
        time: '09:33 AM',
        status: 'Completed',
        dtmfInput: 1,
        transcription: 'Yes, I confirm my emergency appointment this morning. I will be there shortly.',
        sentiment: 'neutral',
        conversation: [
          { sender: 'bot', text: 'Hello Bruce Banner, this is NexaCare AI. Calling to confirm your 10:30 AM appointment today. Press 1 to confirm, 2 to reschedule, 3 to cancel.', time: '09:30 AM' },
          { sender: 'patient', text: 'Yeah, let me press one... OK, confirmed.', time: '09:31 AM' },
          { sender: 'bot', text: 'Thank you Bruce! Your slot is confirmed. See you at 10:30 AM.', time: '09:32 AM' }
        ]
      },
      {
        id: 'CAL-102',
        reminderId: 'REM-006',
        patientName: 'Steve Rogers',
        phone: '+1 (555) 555-1941',
        time: '07:30 AM',
        status: 'No Answer',
        transcription: '',
        sentiment: 'neutral',
        conversation: []
      }
    ];
  });

  const [messageLogs, setMessageLogs] = useState<AIMessageLog[]>(() => {
    return [
      {
        id: 'MSG-201',
        reminderId: 'REM-001',
        type: 'WhatsApp',
        patientName: 'Clint Barton',
        recipient: '+1 (555) 012-3456',
        content: 'Hi Clint Barton, this is NexaCare. Reminder for your appointment with Dr. Alexander Ross tomorrow at 09:00 AM. Please reply with: CONFIRM, RESCHEDULE, or CANCEL.',
        status: 'Read',
        timestamp: '2026-05-22 09:17 AM'
      },
      {
        id: 'MSG-202',
        reminderId: 'REM-003',
        type: 'SMS',
        patientName: 'Natasha Romanoff',
        recipient: '+1 (555) 456-7890',
        content: 'NexaCare Alert: Appointment reminder for Natasha Romanoff with Dr. Lisa Park today at 02:00 PM. Call us immediately to change.',
        status: 'Failed',
        timestamp: '2026-05-23 11:00 AM'
      },
      {
        id: 'MSG-203',
        reminderId: 'REM-004',
        type: 'WhatsApp',
        patientName: 'Tony Stark',
        recipient: '+1 (555) 321-7654',
        content: 'Hi Tony Stark, your appointment with Dr. James Wilson is scheduled for 04:15 PM today. Confirm your booking here.',
        status: 'Delivered',
        timestamp: '2026-05-23 12:10 PM'
      }
    ];
  });

  const [sentimentLogs, setSentimentLogs] = useState<AISentimentLog[]>(() => {
    return [
      {
        id: 'SNT-301',
        patientName: 'Steve Rogers',
        score: 0.2,
        label: 'angry',
        text: 'Missed three consecutive voice call reminders. High anxiety about scheduling.',
        timestamp: '2026-05-23 08:35 AM'
      },
      {
        id: 'SNT-302',
        patientName: 'Natasha Romanoff',
        score: 0.35,
        label: 'frustrated',
        text: 'SMS failed to send twice. Patient unable to get check-in notifications.',
        timestamp: '2026-05-23 11:02 AM'
      },
      {
        id: 'SNT-303',
        patientName: 'Clint Barton',
        score: 0.95,
        label: 'satisfied',
        text: 'Quickly confirmed appointment via interactive WhatsApp buttons.',
        timestamp: '2026-05-22 09:18 AM'
      }
    ];
  });

  const [escalationLogs, setEscalationLogs] = useState<AIEscalationLog[]>(() => {
    return [
      {
        id: 'ESC-401',
        patientName: 'Steve Rogers',
        reason: 'Call retry limit reached with no response, high risk of no-show.',
        status: 'Pending',
        severity: 'high',
        assignedStaff: 'Nurse Jenny',
        timestamp: '2026-05-23 08:36 AM'
      },
      {
        id: 'ESC-402',
        patientName: 'Natasha Romanoff',
        reason: 'Repeated SMS delivery failures. Manual contact required.',
        status: 'Investigating',
        severity: 'medium',
        assignedStaff: 'Receptionist Sarah',
        timestamp: '2026-05-23 11:05 AM'
      }
    ];
  });

  const [liveCall, setLiveCall] = useState<LiveCallState>({
    active: false,
    reminderId: null,
    patientName: '',
    phone: '',
    status: 'Calling',
    transcription: 'Initializing outbound AI connection...',
    conversation: [],
    dtmfLogs: [],
    retryAttempts: 0
  });

  // Schedule a new reminder helper
  const scheduleReminder = useCallback((appt: Appointment, channel: AIReminder['channel'], trigger: AIReminder['timeTrigger']) => {
    const newRem: AIReminder = {
      id: `REM-${String(reminders.length + Date.now()).slice(-3)}`,
      appointmentId: appt.id,
      patientName: appt.patientName,
      patientPhone: '+1 (555) 234-5678', // default mock
      doctorName: appt.doctorName,
      specialty: appt.specialty,
      time: appt.time,
      date: appt.date,
      channel,
      status: 'Pending',
      retryCount: 0,
      sentiment: 'neutral',
      timeTrigger: trigger
    };

    setReminders(prev => [newRem, ...prev]);
    addLiveReminderLog(`Scheduled automated ${channel} (${trigger}) reminder for ${appt.patientName}`);
  }, [reminders, addLiveReminderLog]);

  // Create staff escalation alert
  const createEscalation = useCallback((patientName: string, reason: string, severity: AIEscalationLog['severity']) => {
    const newEsc: AIEscalationLog = {
      id: `ESC-${Date.now().toString().slice(-3)}`,
      patientName,
      reason,
      status: 'Pending',
      severity,
      assignedStaff: severity === 'critical' ? 'On-duty Supervisor' : 'Receptionist Sarah',
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19)
    };

    setEscalationLogs(prev => [newEsc, ...prev]);
    addLiveReminderLog(`🚨 ESCALATION CREATED: ${patientName} (${severity.toUpperCase()}) - ${reason}`);
    triggerEmergencyAlert(`AI Reminder Escalation: ${patientName} requires immediate attention due to: ${reason}`);
  }, [addLiveReminderLog, triggerEmergencyAlert]);

  // Resolve escalation
  const resolveEscalation = useCallback((id: string) => {
    setEscalationLogs(prev => prev.map(esc => esc.id === id ? { ...esc, status: 'Resolved' } : esc));
    addLiveReminderLog(`Resolved staff escalation #${id}`);
  }, [addLiveReminderLog]);

  // Trigger outbound API logic to send a reminder
  const sendReminder = useCallback((reminderId: string) => {
    setReminders(prev => prev.map(rem => {
      if (rem.id === reminderId) {
        addLiveReminderLog(`Processing outgoing ${rem.channel} reminder for ${rem.patientName}`);

        // Simulating immediate API dispatch
        setTimeout(() => {
          setReminders(curr => curr.map(r => {
            if (r.id === reminderId) {
              const success = Math.random() > 0.15; // 85% success rate
              const newStatus = success ? 'Delivered' : 'Failed';

              addLiveReminderLog(`${r.channel} reminder dispatched for ${r.patientName}. Status: ${newStatus}`);

              // Log the message dispatch
              const newMsgLog: AIMessageLog = {
                id: `MSG-${Date.now().toString().slice(-3)}`,
                reminderId: r.id,
                type: r.channel === 'Voice Call' ? 'SMS' : r.channel as any,
                patientName: r.patientName,
                recipient: r.patientPhone,
                content: `NexaCare automated reminder for ${r.patientName}. Your appointment with ${r.doctorName} is on ${r.date} at ${r.time}.`,
                status: success ? 'Delivered' : 'Failed',
                timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19)
              };
              setMessageLogs(m => [newMsgLog, ...m]);

              if (!success) {
                // Handle retry
                const newRetry = r.retryCount + 1;
                addLiveReminderLog(`Warning: Failed sending ${r.channel} to ${r.patientName}. Attempt #${newRetry}`);
                if (newRetry >= 3) {
                  runAfterStateUpdate(() => {
                    createEscalation(r.patientName, `Failed to deliver ${r.channel} after 3 attempts.`, 'high');
                  });
                  return { ...r, status: 'Escalated', retryCount: newRetry, lastAttempt: new Date().toLocaleTimeString() };
                }
                return { ...r, status: 'Failed', retryCount: newRetry, lastAttempt: new Date().toLocaleTimeString() };
              }

              // Simulating a random patient confirming
              if (Math.random() > 0.4) {
                setTimeout(() => {
                  let apptIdToUpdate: string | null = null;
                  let patientName = '';
                  setReminders(last => last.map(lastRem => {
                    if (lastRem.id === reminderId) {
<<<<<<< HEAD
                      addLiveReminderLog(`Patient ${lastRem.patientName} replied: CONFIRMED`);
                      runAfterStateUpdate(() => {
                        updateAppointmentStatus(lastRem.appointmentId, 'In-Progress'); // Sim check in or mark active
                      });
=======
                      patientName = lastRem.patientName;
                      apptIdToUpdate = lastRem.appointmentId;
>>>>>>> 7d93da11478b086abb810321002256048324dae8
                      return { ...lastRem, status: 'Confirmed', sentiment: 'satisfied' };
                    }
                    return lastRem;
                  }));

                  if (patientName) {
                    addLiveReminderLog(`Patient ${patientName} replied: CONFIRMED`);
                    if (apptIdToUpdate) {
                      updateAppointmentStatus(apptIdToUpdate, 'In-Progress'); // Sim check in or mark active
                    }
                    // Log sentiment
                    const newSnt: AISentimentLog = {
                      id: `SNT-${Date.now().toString().slice(-3)}`,
                      patientName: patientName,
                      score: 0.9,
                      label: 'satisfied',
                      text: 'Confirmed via automated message channel.',
                      timestamp: new Date().toLocaleTimeString()
                    };
                    setSentimentLogs(s => [newSnt, ...s]);
                  }
                }, 4000);
              }

              return { ...r, status: newStatus, lastAttempt: new Date().toLocaleTimeString() };
            }
            return r;
          }));
        }, 1500);

        return { ...rem, status: 'Processing' };
      }
      return rem;
    }));
  }, [addLiveReminderLog, createEscalation, updateAppointmentStatus, runAfterStateUpdate]);

  // Retry sending a failed reminder
  const retryReminder = useCallback((reminderId: string) => {
    addLiveReminderLog(`Manual retry initiated for reminder ${reminderId}`);
    setReminders(prev => prev.map(rem => {
      if (rem.id === reminderId) {
        return { ...rem, status: 'Pending', retryCount: Math.max(0, rem.retryCount - 1) };
      }
      return rem;
    }));
    // Trigger sending again
    setTimeout(() => {
      sendReminder(reminderId);
    }, 500);
  }, [sendReminder, addLiveReminderLog]);

  // Escalate a reminder manually
  const escalateReminder = useCallback((reminderId: string, reason: string) => {
    setReminders(prev => prev.map(rem => {
      if (rem.id === reminderId) {
        runAfterStateUpdate(() => {
          createEscalation(rem.patientName, reason, 'high');
        });
        return { ...rem, status: 'Escalated' };
      }
      return rem;
    }));
  }, [createEscalation, runAfterStateUpdate]);

  // WhatsApp click handler simulations
  const triggerWhatsAppResponse = useCallback((reminderId: string, action: 'confirm' | 'reschedule' | 'cancel') => {
    let targetStatus: AIReminder['status'] = 'Delivered';
    let sentimentLabel: AIReminder['sentiment'] = 'neutral';
    let sentimentScore = 0.5;
    let responseMsg = '';
    let apptIdToUpdate: string | undefined;
    let needsEscalation = false;
    let patientName = '';
    let patientPhone = '';

    setReminders(prev => prev.map(rem => {
      if (rem.id === reminderId) {
        patientName = rem.patientName;
        patientPhone = rem.patientPhone;

        if (action === 'confirm') {
          targetStatus = 'Confirmed';
          sentimentLabel = 'satisfied';
          sentimentScore = 0.95;
          responseMsg = 'Thank you! Your appointment is confirmed.';
<<<<<<< HEAD
          runAfterStateUpdate(() => {
            updateAppointmentStatus(rem.appointmentId, 'Scheduled');
          });
=======
          apptIdToUpdate = rem.appointmentId;
>>>>>>> 7d93da11478b086abb810321002256048324dae8
        } else if (action === 'reschedule') {
          targetStatus = 'Pending'; // needs reschedule
          sentimentLabel = 'neutral';
          sentimentScore = 0.6;
          responseMsg = 'Reschedule requested. Our AI bot will provide suggestions.';
        } else if (action === 'cancel') {
          targetStatus = 'Failed';
          sentimentLabel = 'frustrated';
          sentimentScore = 0.3;
          responseMsg = 'Appointment cancellation request received.';
<<<<<<< HEAD
          runAfterStateUpdate(() => {
            updateAppointmentStatus(rem.appointmentId, 'Cancelled');
            createEscalation(rem.patientName, `Patient cancelled appointment via WhatsApp. Manual slot release needed.`, 'medium');
          });
=======
          apptIdToUpdate = rem.appointmentId;
          needsEscalation = true;
>>>>>>> 7d93da11478b086abb810321002256048324dae8
        }
        return { ...rem, status: targetStatus, sentiment: sentimentLabel };
      }
      return rem;
    }));
<<<<<<< HEAD
  }, [addLiveReminderLog, updateAppointmentStatus, createEscalation, runAfterStateUpdate]);
=======

    if (patientName) {
      addLiveReminderLog(`WhatsApp click event caught: ${patientName} selected [${action.toUpperCase()}]`);

      if (action === 'confirm' && apptIdToUpdate) {
        updateAppointmentStatus(apptIdToUpdate, 'Scheduled');
      } else if (action === 'cancel') {
        if (apptIdToUpdate) {
          updateAppointmentStatus(apptIdToUpdate, 'Cancelled');
        }
        if (needsEscalation) {
          createEscalation(patientName, `Patient cancelled appointment via WhatsApp. Manual slot release needed.`, 'medium');
        }
      }

        // Send a WhatsApp reply log
        setTimeout(() => {
          const replyLog: AIMessageLog = {
            id: `MSG-${Date.now().toString().slice(-3)}`,
            reminderId: reminderId,
            type: 'WhatsApp',
            patientName: 'NexaCare Bot',
            recipient: patientPhone,
            content: responseMsg,
            status: 'Sent',
            timestamp: new Date().toLocaleTimeString()
          };
          setMessageLogs(m => [replyLog, ...m]);

        const sntLog: AISentimentLog = {
          id: `SNT-${Date.now().toString().slice(-3)}`,
          patientName: patientName,
          score: sentimentScore,
          label: sentimentLabel,
          text: `Selected ${action} on interactive WhatsApp notification.`,
          timestamp: new Date().toLocaleTimeString()
        };
        setSentimentLogs(s => [sntLog, ...s]);
      }, 1000);
    }
  }, [addLiveReminderLog, updateAppointmentStatus, createEscalation]);
>>>>>>> 7d93da11478b086abb810321002256048324dae8

  // Live Calling Simulation Functions
  const initiateCall = useCallback((reminderId: string) => {
    const rem = reminders.find(r => r.id === reminderId);
    if (!rem) return;

    addLiveReminderLog(`Initiating active AI Outbound Call to ${rem.patientName} (${rem.patientPhone})`);

    setLiveCall({
      active: true,
      reminderId,
      patientName: rem.patientName,
      phone: rem.patientPhone,
      status: 'Calling',
      transcription: 'Calling patient...',
      conversation: [],
      dtmfLogs: [],
      retryAttempts: rem.retryCount
    });

    // Ringing for 2 seconds, then connect
    setTimeout(() => {
      setLiveCall(prev => {
        if (!prev.active || prev.reminderId !== reminderId) return prev;

        const welcomeText = `Hello ${rem.patientName}, this is the NexaCare AI Clinical Assistant. Calling to confirm your appointment with ${rem.doctorName} at ${rem.time} today. Please press 1 to confirm, 2 to request a reschedule, 3 to cancel, or 4 to speak with reception.`;

        return {
          ...prev,
          status: 'Connected',
          transcription: welcomeText,
          conversation: [
            { sender: 'bot', text: welcomeText, time: new Date().toLocaleTimeString() }
          ]
        };
      });
      addLiveReminderLog(`AI Voice Call connected with ${rem.patientName}`);
    }, 2500);
  }, [reminders, addLiveReminderLog]);

  const submitDTMF = useCallback((digit: string) => {
    if (!liveCall.active) return;

    addLiveReminderLog(`DTMF digit received: [${digit}]`);

    const logs = [...liveCall.dtmfLogs, digit];
    let reply = '';
    let nextStatus = liveCall.status;
    let triggerConfirmTimeout = false;
    let triggerEscalationTimeout = false;

    if (digit === '1') {
      reply = 'Thank you for confirming your appointment. We look forward to seeing you. Goodbye!';
      nextStatus = 'Completed';
      triggerConfirmTimeout = true;
    } else if (digit === '2') {
      reply = 'I understand you need to reschedule. Please tell me what day or time works best for you, or press 4 to speak to our front desk.';
      nextStatus = 'Keypad';
    } else if (digit === '3') {
      reply = 'You have selected to cancel. Are you sure? Press 3 again to confirm cancellation, or press 1 to keep your appointment.';
      nextStatus = 'Keypad';
    } else if (digit === '4') {
      reply = 'Transferring you to the reception desk. Please hold for the next available staff member...';
      nextStatus = 'Completed';
      triggerEscalationTimeout = true;
    } else {
      reply = 'Invalid input. Please press 1 to confirm, 2 to reschedule, 3 to cancel, or 4 to talk to reception.';
    }

    const updatedConv = [
      ...liveCall.conversation,
      { sender: 'patient' as const, text: `[DTMF Pressed: Key ${digit}]`, time: new Date().toLocaleTimeString() },
      { sender: 'bot' as const, text: reply, time: new Date().toLocaleTimeString() }
    ];

    setLiveCall({
      ...liveCall,
      status: nextStatus,
      dtmfLogs: logs,
      transcription: reply,
      conversation: updatedConv
    });

    const reminderId = liveCall.reminderId;
    const patientName = liveCall.patientName;

    if (triggerConfirmTimeout && reminderId) {
      setTimeout(() => {
        setReminders(r => r.map(rem => rem.id === reminderId ? { ...rem, status: 'Confirmed', sentiment: 'satisfied' } : rem));
        const activeRem = reminders.find(r => r.id === reminderId);
        if (activeRem) {
          updateAppointmentStatus(activeRem.appointmentId, 'Scheduled');
        }
      }, 1500);
    }

    if (triggerEscalationTimeout && reminderId) {
      setTimeout(() => {
        createEscalation(patientName, 'Patient requested live receptionist transfer during AI reminder call.', 'medium');
        setReminders(r => r.map(rem => rem.id === reminderId ? { ...rem, status: 'Escalated' } : rem));
      }, 1000);
    }
  }, [liveCall, reminders, updateAppointmentStatus, createEscalation, addLiveReminderLog]);

  const speakToBot = useCallback((text: string) => {
    if (!liveCall.active) return;

    addLiveReminderLog(`Patient voice response transcripted: "${text}"`);

    let botResponse = '';
    let nextStatus = liveCall.status;
    const lower = text.toLowerCase();
    let triggerConfirmTimeout = false;
    let triggerEscalationTimeout = false;

    if (lower.includes('confirm') || lower.includes('yes') || lower.includes('fine') || lower.includes('okay') || lower.includes('be there')) {
      botResponse = 'Excellent! I have confirmed your appointment. We have sent a confirmation details card to your phone. Have a wonderful day!';
      nextStatus = 'Completed';
      triggerConfirmTimeout = true;
    } else if (lower.includes('reschedule') || lower.includes('change') || lower.includes('other time') || lower.includes('later')) {
      botResponse = 'Rescheduling slots: I see openings with your doctor at 2:00 PM and 3:30 PM tomorrow. Would either of those work for you?';
    } else if (lower.includes('cancel') || lower.includes('cannot make') || lower.includes('not coming')) {
      botResponse = 'I can assist with cancellation. Would you like me to cancel this slot and queue you for a future date?';
    } else if (lower.includes('operator') || lower.includes('reception') || lower.includes('human') || lower.includes('speak to') || lower.includes('help')) {
      botResponse = 'Hold on while I connect you with a live receptionist. One moment please...';
      nextStatus = 'Completed';
      triggerEscalationTimeout = true;
    } else {
      botResponse = 'I heard you, but I did not catch a booking command. Could you please say "confirm", "reschedule", or "cancel"?';
    }

    const updatedConv = [
      ...liveCall.conversation,
      { sender: 'patient' as const, text, time: new Date().toLocaleTimeString() },
      { sender: 'bot' as const, text: botResponse, time: new Date().toLocaleTimeString() }
    ];

    setLiveCall({
      ...liveCall,
      status: nextStatus,
      transcription: botResponse,
      conversation: updatedConv
    });

    const reminderId = liveCall.reminderId;
    const patientName = liveCall.patientName;

    if (triggerConfirmTimeout && reminderId) {
      setTimeout(() => {
        setReminders(r => r.map(rem => rem.id === reminderId ? { ...rem, status: 'Confirmed', sentiment: 'satisfied' } : rem));
      }, 1500);
    }

    if (triggerEscalationTimeout && reminderId) {
      setTimeout(() => {
        createEscalation(patientName, 'Patient requested live agent transfer via voice bot command.', 'medium');
        setReminders(r => r.map(rem => rem.id === reminderId ? { ...rem, status: 'Escalated' } : rem));
      }, 1000);
    }
  }, [liveCall, createEscalation, addLiveReminderLog]);

  const hangUpCall = useCallback(() => {
    if (!liveCall.active) return;

    addLiveReminderLog(`Voice Call with ${liveCall.patientName} ended.`);

    // Save to historical call logs
    const newLog: AICallLog = {
      id: `CAL-${Date.now().toString().slice(-3)}`,
      reminderId: liveCall.reminderId || '',
      patientName: liveCall.patientName,
      phone: liveCall.phone,
      time: new Date().toLocaleTimeString(),
      status: liveCall.status === 'Completed' ? 'Completed' : 'Failed',
      transcription: liveCall.transcription,
      sentiment: liveCall.status === 'Completed' ? 'satisfied' : 'neutral',
      conversation: liveCall.conversation
    };

    setCallLogs(prev => [newLog, ...prev]);
    setLiveCall(prev => ({ ...prev, active: false }));
  }, [liveCall, addLiveReminderLog]);

  // WhatsApp Dispatch Helper
  const sendWhatsAppMessage = useCallback((reminderId: string, template: string) => {
    const rem = reminders.find(r => r.id === reminderId);
    if (!rem) return;

    addLiveReminderLog(`WhatsApp API dispatched for reminder ${reminderId} using template "${template}"`);

    setReminders(prev => prev.map(r => r.id === reminderId ? { ...r, status: 'Processing' } : r));

    setTimeout(() => {
      setReminders(curr => curr.map(c => c.id === reminderId ? { ...c, status: 'Delivered' } : c));
      const msgLog: AIMessageLog = {
        id: `MSG-${Date.now().toString().slice(-3)}`,
        reminderId: rem.id,
        type: 'WhatsApp',
        patientName: rem.patientName,
        recipient: rem.patientPhone,
        content: `[Template: ${template}] Hello ${rem.patientName}, your appointment with ${rem.doctorName} is scheduled.`,
        status: 'Delivered',
        timestamp: new Date().toLocaleTimeString()
      };
      setMessageLogs(m => [msgLog, ...m]);
    }, 1000);
  }, [reminders, addLiveReminderLog]);

  // SMS Dispatch Helper
  const sendSMSMessage = useCallback((reminderId: string, template: string) => {
    const rem = reminders.find(r => r.id === reminderId);
    if (!rem) return;

    addLiveReminderLog(`SMS Gateway dispatched for reminder ${reminderId} using template "${template}"`);

    setReminders(prev => prev.map(r => r.id === reminderId ? { ...r, status: 'Processing' } : r));

    setTimeout(() => {
      setReminders(curr => curr.map(c => c.id === reminderId ? { ...c, status: 'Delivered' } : c));
      const msgLog: AIMessageLog = {
        id: `MSG-${Date.now().toString().slice(-3)}`,
        reminderId: rem.id,
        type: 'SMS',
        patientName: rem.patientName,
        recipient: rem.patientPhone,
        content: `[Template: ${template}] Hello ${rem.patientName}, your appointment details are...`,
        status: 'Delivered',
        timestamp: new Date().toLocaleTimeString()
      };
      setMessageLogs(m => [msgLog, ...m]);
    }, 1000);
  }, [reminders, addLiveReminderLog]);

  // Symptom Analysis Service
  const analyzeSymptoms = async (symptoms: string): Promise<SymptomAnalysisResult> => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const lower = symptoms.toLowerCase();
        let department = 'Cardiology';
        let doctorName = 'Dr. Alexander Ross';
        let specialty = 'Cardiology';
        let urgency: SymptomAnalysisResult['urgency'] = 'Low';
        let urgencyScore = 35;
        let confidenceScore = 88;
        let languageDetected = 'English';

        // Check language
        if (lower.includes('dolor') || lower.includes('pecho') || lower.includes('corazon')) {
          languageDetected = 'Spanish (ES)';
        } else if (lower.includes('schmerz') || lower.includes('herz')) {
          languageDetected = 'German (DE)';
        }

        // Cardiology
        if (lower.includes('chest') || lower.includes('heart') || lower.includes('breath') || lower.includes('palpitation') || lower.includes('pecho')) {
          department = 'Cardiology';
          doctorName = 'Dr. Alexander Ross';
          specialty = 'Cardiology';
          urgency = 'High';
          urgencyScore = 85;
          confidenceScore = 94;
        }
        // Pediatrics
        else if (lower.includes('child') || lower.includes('kid') || lower.includes('baby') || lower.includes('pediatric') || lower.includes('boy') || lower.includes('girl')) {
          department = 'Pediatrics';
          doctorName = 'Dr. Emily Chen';
          specialty = 'Pediatrics';
          urgency = 'Medium';
          urgencyScore = 55;
          confidenceScore = 91;
        }
        // Orthopedics
        else if (lower.includes('bone') || lower.includes('fracture') || lower.includes('knee') || lower.includes('joint') || lower.includes('fall') || lower.includes('shoulder')) {
          department = 'Orthopedics';
          doctorName = 'Dr. James Wilson';
          specialty = 'Orthopedics';
          urgency = 'Medium';
          urgencyScore = 60;
          confidenceScore = 89;
        }
        // Neurology
        else if (lower.includes('brain') || lower.includes('seizure') || lower.includes('headache') || lower.includes('migraine') || lower.includes('stroke')) {
          department = 'Neurology';
          doctorName = 'Dr. Lisa Park';
          specialty = 'Neurology';
          urgency = 'High';
          urgencyScore = 78;
          confidenceScore = 92;
        }
        // Emergency
        else if (lower.includes('bleed') || lower.includes('accident') || lower.includes('cut') || lower.includes('wound') || lower.includes('critical') || lower.includes('unconscious')) {
          department = 'Emergency';
          doctorName = 'Dr. Sarah Vance';
          specialty = 'Emergency Medicine';
          urgency = 'Critical';
          urgencyScore = 98;
          confidenceScore = 97;
        }

        const suggestedSlots = [
          '09:30 AM',
          '11:15 AM',
          '02:30 PM',
          '04:00 PM'
        ];

        resolve({
          department,
          doctorName,
          specialty,
          urgency,
          urgencyScore,
          confidenceScore,
          languageDetected,
          suggestedSlots
        });
      }, 1500); // simulate delay
    });
  };

  // BACKGROUND SIMULATOR LOOP
  // To make the dashboard feel real-time and alive, we simulate background reminder processing,
  // changes in status, failed alerts, and active queue updates periodically.
  useEffect(() => {
    const interval = setInterval(() => {
      // Find a random pending reminder and process it
      setReminders(prev => {
        const pending = prev.filter(r => r.status === 'Pending');
        if (pending.length === 0) return prev;

        // Choose a random one
        const randomIndex = Math.floor(Math.random() * pending.length);
        const target = pending[randomIndex];

        // Trigger its transmission in background
        setTimeout(() => {
          sendReminder(target.id);
        }, 100);

        return prev;
      });

      // Periodically trigger a random message log delivery or update
      setMessageLogs(prev => {
        const undelivered = prev.filter(m => m.status === 'Delivered');
        if (undelivered.length > 0 && Math.random() > 0.6) {
          const randomIndex = Math.floor(Math.random() * undelivered.length);
          const target = undelivered[randomIndex];
          addLiveReminderLog(`WhatsApp Read receipt received from ${target.patientName}`);
          return prev.map(m => m.id === target.id ? { ...m, status: 'Read' } : m);
        }
        return prev;
      });

    }, 15000); // run every 15 seconds

    return () => clearInterval(interval);
  }, [sendReminder, addLiveReminderLog]);

  return (
    <AIContext.Provider value={{
      reminders,
      callLogs,
      messageLogs,
      sentimentLogs,
      escalationLogs,
      liveCall,
      scheduleReminder,
      sendReminder,
      retryReminder,
      escalateReminder,
      initiateCall,
      submitDTMF,
      speakToBot,
      hangUpCall,
      sendWhatsAppMessage,
      sendSMSMessage,
      triggerWhatsAppResponse,
      analyzeSymptoms,
      createEscalation,
      resolveEscalation,
      addLiveReminderLog,
      liveLogs
    }}>
      {children}
    </AIContext.Provider>
  );
};

export const useAI = () => {
  const context = useContext(AIContext);
  if (context === undefined) {
    throw new Error('useAI must be used within an AIProvider');
  }
  return context;
};
