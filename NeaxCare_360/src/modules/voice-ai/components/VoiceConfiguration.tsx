import { useState, type ChangeEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { VoiceConfiguration } from '../types';
import { VOICE_LANGUAGES, VOICE_PROFILES } from '../data';
import { lightInputClassName, lightSelectClassName } from './lightFormStyles';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

interface VoiceConfigurationProps {
  value: VoiceConfiguration;
  onChange: (next: VoiceConfiguration) => void;
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
      {children}
    </label>
  );
}

function SelectField({
  id,
  value,
  onChange,
  options,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={lightSelectClassName}
    >
      {options.map((option) => (
        <option key={option} value={option} className="text-neutral-900 dark:text-neutral-100">
          {option}
        </option>
      ))}
    </select>
  );
}

function SecretInput({
  id,
  value,
  onChange,
  label,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          autoComplete="off"
          className={cn('pr-10', lightInputClassName)}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}

export function VoiceConfigurationForm({ value, onChange }: VoiceConfigurationProps) {
  const update = <K extends keyof VoiceConfiguration>(key: K, next: VoiceConfiguration[K]) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 md:p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Voice Configuration</h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Configure telephony, voice profile, and AI status for hospital callers.
          </p>
        </div>
        <Badge
          className={cn(
            'border',
            value.aiStatus === 'Active'
              ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
          )}
        >
          {value.aiStatus}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <FieldLabel htmlFor="provider">Telephony Provider</FieldLabel>
          <SelectField
            id="provider"
            value={value.provider}
            onChange={(v) => update('provider', v as VoiceConfiguration['provider'])}
            options={['Exotel', 'Twilio']}
          />
        </div>
        <div>
          <FieldLabel htmlFor="voiceGender">Voice Gender</FieldLabel>
          <SelectField
            id="voiceGender"
            value={value.voiceGender}
            onChange={(v) => update('voiceGender', v as VoiceConfiguration['voiceGender'])}
            options={['Male', 'Female', 'Neutral']}
          />
        </div>
        <div>
          <FieldLabel htmlFor="voiceProfile">Voice Profile</FieldLabel>
          <SelectField
            id="voiceProfile"
            value={value.voiceProfile}
            onChange={(v) => update('voiceProfile', v)}
            options={VOICE_PROFILES}
          />
        </div>
        <div>
          <FieldLabel htmlFor="defaultLanguage">Default Language</FieldLabel>
          <SelectField
            id="defaultLanguage"
            value={value.defaultLanguage}
            onChange={(v) => update('defaultLanguage', v)}
            options={VOICE_LANGUAGES}
          />
        </div>
        <div>
          <FieldLabel htmlFor="receptionNumber">Reception Number</FieldLabel>
          <Input
            id="receptionNumber"
            type="tel"
            value={value.receptionNumber}
            onChange={(e) => update('receptionNumber', e.target.value)}
            className={lightInputClassName}
          />
        </div>
        <div>
          <FieldLabel htmlFor="retryCount">Retry Count</FieldLabel>
          <Input
            id="retryCount"
            type="number"
            min={0}
            max={5}
            value={value.retryCount}
            onChange={(e) => update('retryCount', Number(e.target.value) || 0)}
            className={lightInputClassName}
          />
        </div>
        <div>
          <FieldLabel htmlFor="fromNumber">From Number</FieldLabel>
          <Input
            id="fromNumber"
            type="tel"
            value={value.fromNumber}
            onChange={(e) => update('fromNumber', e.target.value)}
            className={lightInputClassName}
          />
        </div>
        <div>
          <FieldLabel htmlFor="inboundDid">Inbound DID</FieldLabel>
          <Input
            id="inboundDid"
            type="tel"
            value={value.inboundDid}
            onChange={(e) => update('inboundDid', e.target.value)}
            className={lightInputClassName}
          />
        </div>
        <SecretInput
          id="exotelSid"
          label="Exotel SID"
          value={value.exotelSid}
          onChange={(v) => update('exotelSid', v)}
        />
        <SecretInput
          id="exotelApiKey"
          label="Exotel API Key"
          value={value.exotelApiKey}
          onChange={(v) => update('exotelApiKey', v)}
        />
        <SecretInput
          id="exotelToken"
          label="Exotel Token"
          value={value.exotelToken}
          onChange={(v) => update('exotelToken', v)}
        />
        <div>
          <FieldLabel htmlFor="exotelSubdomain">Exotel Subdomain</FieldLabel>
          <Input
            id="exotelSubdomain"
            value={value.exotelSubdomain}
            onChange={(e) => update('exotelSubdomain', e.target.value)}
            className={lightInputClassName}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">AI Status</p>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Active / Inactive</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value.aiStatus === 'Active'}
          aria-label="Toggle AI status"
          onClick={() => update('aiStatus', value.aiStatus === 'Active' ? 'Inactive' : 'Active')}
          className={cn(
            'relative h-7 w-12 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
            value.aiStatus === 'Active' ? 'bg-emerald-500' : 'bg-neutral-300'
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white dark:bg-neutral-900 shadow transition-transform',
              value.aiStatus === 'Active' && 'translate-x-5'
            )}
          />
        </button>
      </div>
    </div>
  );
}
