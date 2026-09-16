import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  formatAcknowledgedBy,
  formatAlertDateTime,
  formatAlertType,
  isAlertActive,
} from '@/services/icuAlertService';
import type { IcuAlert } from '@/types/icuAlert';

interface CriticalAlertCardProps {
  alert: IcuAlert;
  onAcknowledge?: (alertId: number) => void;
  isAcknowledging?: boolean;
  currentUserName?: string;
  currentUserId?: string | number | null;
  compact?: boolean;
}

export function CriticalAlertCard({
  alert,
  onAcknowledge,
  isAcknowledging = false,
  currentUserName,
  currentUserId,
  compact = false,
}: CriticalAlertCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const isActive = isAlertActive(alert);
  const isCritical = alert.severity === 'critical';
  const patientLabel = alert.patient_name ?? 'Unassigned Patient';
  const bedLabel = alert.bed_name ?? `Bed ${alert.bed_id}`;

  const cardTone = isActive
    ? isCritical
      ? 'border-rose-300 bg-rose-50'
      : 'border-amber-300 bg-amber-50'
    : 'border-emerald-200 bg-emerald-50/70';

  return (
    <div
      className={`rounded-xl border p-4 flex flex-col gap-3 ${cardTone} ${
        compact ? '' : 'sm:flex-row sm:items-start sm:justify-between'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-bold text-sm text-neutral-900">{formatAlertType(alert)}</p>
          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
              isCritical ? 'bg-rose-200 text-rose-800' : 'bg-amber-200 text-amber-800'
            }`}
          >
            {alert.severity}
          </span>
          {!isActive && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200">
              <Check className="h-3 w-3" />
              Acknowledged
            </span>
          )}
        </div>

        <p className="text-xs text-neutral-700 mt-1">
          {patientLabel} — {bedLabel}
        </p>
        <p className="text-xs text-neutral-600 mt-1">{alert.message}</p>

        {!isActive && (
          <div className="mt-2 rounded-lg border border-emerald-100 bg-white/70 px-3 py-2 text-[11px] text-neutral-600 space-y-1">
            <p>
              <span className="font-semibold text-neutral-500">Acknowledged By: </span>
              {formatAcknowledgedBy(alert.acknowledged_by, currentUserName, currentUserId)}
            </p>
            <p>
              <span className="font-semibold text-neutral-500">Acknowledged At: </span>
              {formatAlertDateTime(alert.acknowledged_at)}
            </p>
            <p className="text-emerald-700 font-semibold">Handled By Medical Staff</p>
          </div>
        )}

        {showDetails && (
          <div className="mt-2 rounded-lg border border-neutral-200 bg-white/80 px-3 py-2 text-[11px] text-neutral-600 space-y-1">
            <p>
              <span className="font-semibold text-neutral-500">Vital Type: </span>
              {alert.vital_type}
            </p>
            <p>
              <span className="font-semibold text-neutral-500">Value: </span>
              {alert.value}
              {alert.threshold_min != null ? ` | Min: ${alert.threshold_min}` : ''}
              {alert.threshold_max != null ? ` | Max: ${alert.threshold_max}` : ''}
            </p>
            <p>
              <span className="font-semibold text-neutral-500">Triggered At: </span>
              {formatAlertDateTime(alert.created_at)}
            </p>
            <p>
              <span className="font-semibold text-neutral-500">Status: </span>
              {alert.status}
            </p>
          </div>
        )}

        {!compact && (
          <p className="text-[10px] text-neutral-400 mt-2 font-mono">
            Alert ID: {alert.id} · {formatAlertDateTime(alert.created_at)}
          </p>
        )}
      </div>

      <div className={`flex ${compact ? 'flex-row' : 'flex-col sm:items-end'} gap-2 shrink-0`}>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setShowDetails((prev) => !prev)}
          className="border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
        >
          {showDetails ? (
            <>
              <ChevronUp size={14} className="mr-1" />
              Hide Details
            </>
          ) : (
            <>
              <ChevronDown size={14} className="mr-1" />
              View Details
            </>
          )}
        </Button>

        {isActive && onAcknowledge && (
          <Button
            type="button"
            size="sm"
            disabled={isAcknowledging}
            onClick={() => onAcknowledge(alert.id)}
            className="shrink-0"
          >
            {isAcknowledging ? (
              <>
                <Loader2 size={14} className="mr-1 animate-spin" />
                Acknowledging...
              </>
            ) : (
              <>
                <Check size={14} className="mr-1" />
                Acknowledge
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
