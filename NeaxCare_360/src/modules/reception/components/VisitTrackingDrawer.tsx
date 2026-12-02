import { useEffect, useState } from 'react';
import {
  Activity,
  Bed,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  Sheet,
  SheetBody,
  SheetCloseButton,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import type { VisitAppointment } from '../types';
import { VisitStatusBadge } from './VisitStatusBadge';
import {
  buildVisitTrackingSteps,
  cleanVisitNotes,
  computeVisitDuration,
} from '../services/visitTrackingRules';

interface VisitTrackingDrawerProps {
  open: boolean;
  visit: VisitAppointment | null;
  loading?: boolean;
  locale?: string;
  onClose: () => void;
}

function formatTrackingTimestamp(raw?: string | null, locale = 'en-IN'): string {
  if (!raw || !String(raw).trim()) return '—';
  const trimmed = String(raw).trim();

  // Bare YYYY-MM-DD
  const bareMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (bareMatch) {
    const d = new Date(Number(bareMatch[1]), Number(bareMatch[2]) - 1, Number(bareMatch[3]));
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(d);
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed;

  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

export function VisitTrackingDrawer({
  open,
  visit,
  loading = false,
  locale = 'en-IN',
  onClose,
}: VisitTrackingDrawerProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!open || !visit?.checkInTime || visit?.checkOutTime) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [open, visit?.checkInTime, visit?.checkOutTime]);

  const duration = computeVisitDuration(visit?.checkInTime, visit?.checkOutTime, nowMs);
  const steps = visit ? buildVisitTrackingSteps(visit) : [];
  const cleanedNotes = cleanVisitNotes(visit?.notes);
  const isCompletedOrCheckedOut =
    visit?.visitStatus === 'Completed' || visit?.visitStatus === 'Checked Out';
  const hasAdmissionInfo = Boolean(
    visit?.admissionStatus ||
      visit?.admissionNumber ||
      visit?.recommendedWard ||
      visit?.allocatedBedName ||
      visit?.admissionRecommended
  );

  return (
    <Sheet open={open && !!visit} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg md:max-w-xl">
        <SheetHeader>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800/60 shrink-0">
              <Activity size={18} />
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span className="truncate">Patient Visit Tracking</span>
                {visit && <VisitStatusBadge status={visit.visitStatus} />}
                {loading && <Loader2 size={14} className="animate-spin text-indigo-500 shrink-0" />}
              </SheetTitle>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-mono truncate">
                {visit?.appointmentNumber || `APT-${visit?.appointmentId}`} • {visit?.patientName}
              </p>
            </div>
          </div>
          <SheetCloseButton />
        </SheetHeader>

        <SheetBody>
          {visit && (
            <DetailViewBody onClose={onClose}>
              {/* 3-Card Check-In / Check-Out Timing Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-neutral-200 dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-900/60 p-3 space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <LogIn size={12} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Checked-In Time</span>
                  </span>
                  <p className="text-xs font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                    {visit.checkInTime ? formatTrackingTimestamp(visit.checkInTime, locale) : '—'}
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-900/60 p-3 space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <LogOut size={12} className="text-sky-600 dark:text-sky-400" />
                    <span>Checked-Out Time</span>
                  </span>
                  <p className="text-xs font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                    {visit.checkOutTime
                      ? formatTrackingTimestamp(visit.checkOutTime, locale)
                      : isCompletedOrCheckedOut
                        ? formatTrackingTimestamp(visit.updatedAt, locale)
                        : 'In Clinic'}
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-900/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      <Clock size={12} className="text-indigo-600 dark:text-indigo-400" />
                      <span>Duration</span>
                    </span>
                    {duration.isLive && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Live
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                    {duration.formatted}
                  </p>
                </div>
              </div>

              {/* Patient Journey Timeline */}
              <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-indigo-500" />
                  <span>Check-In / Check-Out Journey</span>
                </h4>

                <ol className="space-y-3">
                  {steps.map((step, index) => {
                    const isDone = step.state === 'completed';
                    const isCurrent = step.state === 'current';
                    return (
                      <li key={step.key} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <span
                            className={
                              isDone
                                ? 'w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0'
                                : isCurrent
                                  ? 'w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/40 flex items-center justify-center shrink-0'
                                  : 'w-6 h-6 rounded-full bg-neutral-100 dark:bg-slate-800 text-neutral-400 border border-neutral-200 dark:border-slate-700 flex items-center justify-center shrink-0'
                            }
                          >
                            {isDone ? (
                              <CheckCircle2 size={13} />
                            ) : (
                              <span className="text-[10px] font-mono font-bold">{index + 1}</span>
                            )}
                          </span>
                          {index < steps.length - 1 && (
                            <span className="w-px h-4 bg-neutral-200 dark:bg-slate-800 mt-1" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 pt-0.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-900 dark:text-white">
                              {step.title}
                            </span>
                            {step.timestamp && (
                              <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                                {formatTrackingTimestamp(step.timestamp, locale)}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {step.subtitle}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Patient & Appointment Details */}
              <DetailViewGrid>
                <DetailViewField
                  label="Patient Name"
                  value={visit.patientName}
                  variant="highlight"
                />
                <DetailViewField
                  label="Patient Code / ID"
                  value={visit.patientCode || `#${visit.patientId}`}
                  variant="mono"
                />
                <DetailViewField
                  label="Appointment Number"
                  value={visit.appointmentNumber || `APT-${visit.appointmentId}`}
                  variant="mono"
                />
                <DetailViewField
                  label="Scheduled Date & Time"
                  value={[visit.appointmentDate, visit.appointmentTime].filter(Boolean).join(' • ') || '—'}
                  variant="mono"
                />
                <DetailViewField
                  label="Attending Doctor"
                  value={visit.doctorName || '—'}
                />
                <DetailViewField
                  label="Department / Type"
                  value={[visit.departmentName, visit.appointmentType].filter(Boolean).join(' • ') || '—'}
                />
                <DetailViewField
                  label="Queue Token"
                  value={
                    visit.queueToken
                      ? `${visit.queueToken}${visit.queueStatus ? ` (${visit.queueStatus})` : ''}`
                      : '—'
                  }
                  variant="mono"
                />
                <DetailViewField
                  label="Contact"
                  value={[visit.patientPhone, visit.patientEmail].filter(Boolean).join(' • ') || '—'}
                />
              </DetailViewGrid>

              {/* Admission Info (if applicable) */}
              {hasAdmissionInfo && (
                <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    <Bed size={13} />
                    <span>IPD / Admission Tracking</span>
                  </div>
                  <DetailViewGrid>
                    <DetailViewField
                      label="Admission Status"
                      value={visit.admissionStatus || (visit.admissionRecommended ? 'Recommended' : '—')}
                    />
                    <DetailViewField
                      label="Admission #"
                      value={visit.admissionNumber || '—'}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Ward / Bed"
                      value={[visit.recommendedWard, visit.allocatedBedName].filter(Boolean).join(' • ') || '—'}
                    />
                  </DetailViewGrid>
                </div>
              )}

              {/* Symptoms / Clinical Notes */}
              {(visit.symptoms || visit.reason || cleanedNotes) && (
                <div className="rounded-xl border border-neutral-200 dark:border-slate-800 bg-neutral-50/70 dark:bg-slate-900/60 p-3.5 space-y-2 text-xs">
                  {(visit.symptoms || visit.reason) && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                        Symptoms / Reason
                      </span>
                      <p className="text-neutral-800 dark:text-neutral-200 mt-0.5">
                        {visit.symptoms || visit.reason}
                      </p>
                    </div>
                  )}
                  {cleanedNotes && (
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                        Reception / Clinical Notes
                      </span>
                      <p className="text-neutral-700 dark:text-neutral-300 mt-0.5 italic">
                        {cleanedNotes}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </DetailViewBody>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
