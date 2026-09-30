import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X, Award, Sparkles, Trash2, Phone, User } from 'lucide-react';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';

export interface SuccessPopupProps {
  open: boolean;
  title: string;
  message?: string;
  type?: 'create' | 'update' | 'delete';
  /** Auto-close without action button. Defaults to true. */
  autoDismiss?: boolean;
  /** Auto-close delay in ms. Defaults to 1000. */
  dismissMs?: number;
  entityType?: 'doctor' | 'patient';
  doctorInfo?: {
    first_name: string;
    last_name: string;
    doctor_code?: string;
    specialization: string;
    department?: string;
    profile_image?: string | null;
  } | null;
  patientInfo?: {
    first_name: string;
    last_name: string;
    patient_code?: string;
    phone?: string;
    gender?: string;
    blood_group?: string;
  } | null;
  onClose: () => void;
}

function getDefaultMessage(
  entityType: 'doctor' | 'patient',
  type: 'create' | 'update' | 'delete'
): string {
  const entity = entityType === 'patient' ? 'patient' : 'doctor';
  if (type === 'create') {
    return `The ${entity} record has been created successfully.`;
  }
  if (type === 'delete') {
    return `The ${entity} profile has been deleted and removed successfully.`;
  }
  return `The ${entity} profile was updated successfully.`;
}

export function SuccessPopup({
  open,
  title,
  message,
  type = 'update',
  autoDismiss = true,
  dismissMs = 1000,
  entityType = 'doctor',
  doctorInfo,
  patientInfo,
  onClose,
}: SuccessPopupProps) {
  useOverlayScrollLock(open);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !autoDismiss) return;
    const timer = setTimeout(onClose, dismissMs);
    return () => clearTimeout(timer);
  }, [open, autoDismiss, dismissMs, onClose]);

  const isCreate = type === 'create';
  const isDelete = type === 'delete';
  const isPatient = entityType === 'patient';
  const info = isPatient ? patientInfo : doctorInfo;

  const theme = {
    sparkleColor: isDelete ? 'bg-rose-400' : 'bg-emerald-400',
    badgeGradient: isDelete
      ? 'from-rose-400 to-pink-500 shadow-rose-500/30'
      : 'from-emerald-400 to-teal-500 shadow-emerald-500/30',
    pulseBorder: isDelete ? 'border-rose-400/40' : 'border-emerald-400/40',
    buttonGradient: isDelete
      ? 'from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700'
      : 'from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700',
    cardBg: isDelete ? 'bg-rose-50/50 border-rose-100/50' : 'bg-neutral-50 border-neutral-100',
    codeBadge: isDelete
      ? 'text-rose-600 bg-rose-50 border-rose-100'
      : 'text-emerald-600 bg-emerald-50 border-emerald-100',
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-neutral-900/60 backdrop-blur-md cursor-pointer"
          onClick={onClose}
        >
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className={`absolute w-2 h-2 ${theme.sparkleColor} rounded-full opacity-60`}
                initial={{
                  x: '50vw',
                  y: '50vh',
                  scale: 0,
                }}
                animate={{
                  x: `${Math.random() * 100}vw`,
                  y: `${Math.random() * 100}vh`,
                  scale: [0, 1.2, 0],
                }}
                transition={{
                  duration: 2 + Math.random() * 2,
                  repeat: Infinity,
                  delay: i * 0.4,
                }}
              />
            ))}
          </div>

          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative w-full max-w-md bg-white dark:bg-[#0b0f19] border border-neutral-100 dark:border-white/10 rounded-3xl shadow-xl p-6 text-center cursor-default max-h-[min(90dvh,calc(100vh-2rem))] overflow-y-auto"
            data-overlay-scrollable
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Right Close "X" Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="absolute top-4 right-4 z-30 p-2 rounded-full border border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-500 hover:text-neutral-800 transition-all cursor-pointer shadow-xs active:scale-95"
              aria-label="Close modal"
            >
              <X size={18} className="stroke-[2.5]" />
            </button>

            <div className="relative flex justify-center mb-6">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
                className={`relative z-10 w-20 h-20 bg-gradient-to-tr ${theme.badgeGradient} rounded-full flex items-center justify-center shadow-lg`}
              >
                {isDelete ? (
                  <Trash2 size={36} className="text-white stroke-[2.5px]" />
                ) : (
                  <Check size={40} className="text-white stroke-[3px]" />
                )}
              </motion.div>
              <motion.div
                animate={{ scale: [1, 1.3, 1], opacity: [0.4, 0, 0.4] }}
                transition={{ duration: 2, repeat: Infinity }}
                className={`absolute inset-0 m-auto w-24 h-24 border-2 ${theme.pulseBorder} rounded-full pointer-events-none`}
              />
            </div>

            <h3 className="text-2xl font-bold bg-gradient-to-r from-neutral-900 to-neutral-700 dark:from-white dark:to-neutral-300 bg-clip-text text-transparent">
              {title}
            </h3>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2 font-medium">
              {message || getDefaultMessage(entityType, type)}
            </p>

            {info && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className={`mt-6 p-4 border dark:border-white/10 rounded-2xl text-left flex items-center gap-4 ${theme.cardBg}`}
              >
                <div className="relative shrink-0 w-16 h-16 rounded-xl bg-neutral-200 dark:bg-white/10 border border-neutral-300 dark:border-white/5 overflow-hidden flex items-center justify-center">
                  {!isPatient && doctorInfo?.profile_image ? (
                    <img
                      src={doctorInfo.profile_image}
                      alt={`${doctorInfo.first_name} ${doctorInfo.last_name}`}
                      className={`w-full h-full object-cover ${isDelete ? 'grayscale opacity-70' : ''}`}
                    />
                  ) : (
                    <div className="font-bold text-lg text-neutral-500">
                      {`${info.first_name?.[0] ?? ''}${info.last_name?.[0] ?? ''}`.toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {isPatient && patientInfo ? (
                    <>
                      <h4
                        className={`text-base font-bold text-neutral-800 dark:text-white flex items-center gap-1.5 leading-snug ${isDelete ? 'line-through text-neutral-500 dark:text-neutral-400' : ''}`}
                      >
                        {patientInfo.first_name} {patientInfo.last_name}
                        {!isDelete && <Sparkles size={14} className="text-amber-500 fill-amber-500 shrink-0" />}
                      </h4>
                      <p className="text-xs font-semibold text-neutral-500 mt-0.5 flex items-center gap-1">
                        <User size={12} className="text-cyan-500" />
                        {patientInfo.gender || 'N/A'}
                        {patientInfo.blood_group ? ` · ${patientInfo.blood_group}` : ''}
                      </p>
                      {patientInfo.phone && (
                        <p className="text-xs font-semibold text-neutral-500 mt-0.5 flex items-center gap-1">
                          <Phone size={12} className="text-indigo-500" />
                          {patientInfo.phone}
                        </p>
                      )}
                      {patientInfo.patient_code && (
                        <p className={`text-[11px] font-mono font-bold border px-1.5 py-0.5 rounded-md mt-1.5 w-max ${theme.codeBadge}`}>
                          {patientInfo.patient_code}
                        </p>
                      )}
                    </>
                  ) : doctorInfo ? (
                    <>
                      <h4
                        className={`text-base font-bold text-neutral-800 dark:text-white flex items-center gap-1.5 leading-snug ${isDelete ? 'line-through text-neutral-500 dark:text-neutral-400' : ''}`}
                      >
                        Dr. {doctorInfo.first_name} {doctorInfo.last_name}
                        {!isDelete && <Sparkles size={14} className="text-amber-500 fill-amber-500 shrink-0" />}
                      </h4>
                      <p className="text-xs font-semibold text-neutral-500 mt-0.5 flex items-center gap-1">
                        <Award size={12} className="text-indigo-500" />
                        {doctorInfo.specialization}
                      </p>
                      {doctorInfo.doctor_code && (
                        <p className={`text-[11px] font-mono font-bold border px-1.5 py-0.5 rounded-md mt-1.5 w-max ${theme.codeBadge}`}>
                          {doctorInfo.doctor_code}
                        </p>
                      )}
                    </>
                  ) : null}
                </div>
              </motion.div>
            )}

            {!autoDismiss && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  className={`w-full bg-gradient-to-r ${theme.buttonGradient} text-white font-bold text-sm py-3 px-6 rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer pointer-events-auto active:scale-98`}
                >
                  Awesome, Continue
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
