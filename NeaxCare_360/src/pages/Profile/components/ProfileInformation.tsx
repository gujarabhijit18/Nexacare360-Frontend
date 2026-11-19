import React from 'react';
import { useTranslation } from 'react-i18next';
import { UserProfile } from '../../../types/profile';
import { User, Mail, Phone, Calendar, MapPin, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import { toTitleCase } from '@/utils/formatDisplayText';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface ProfileInformationProps {
  profile: UserProfile;
}

export const ProfileInformation: React.FC<ProfileInformationProps> = ({ profile }) => {
  const { t } = useTranslation();
  const fieldGroupClass = 'space-y-1.5 text-sm leading-snug';
  const labelClass =
    'text-[1.05em] font-bold text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 tracking-wide';
  const valueClass = 'text-[1em] text-neutral-800 dark:text-neutral-300';

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Not available';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr: string | null) => {
    if (!dateStr) return 'Not available';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5"
    >
      <h4 className="font-bold text-sm uppercase tracking-wider text-white">{t('profilePage.sections.personalInfo', 'Personal Information')}</h4>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <User size={12} strokeWidth={2.25} /> {t('profilePage.fields.fullName', 'Full Name')}
          </label>
          <p className={valueClass}>
            {toTitleCase(profile.full_name) || '—'}
          </p>
        </div>

        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <Mail size={12} strokeWidth={2.25} /> {t('profilePage.fields.email', 'Email')}
          </label>
          <p className={valueClass}>{profile.email || '—'}</p>
        </div>

        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <Phone size={12} strokeWidth={2.25} /> {t('profilePage.fields.phone', 'Phone')}
          </label>
          <p className={valueClass}>{profile.phone || '—'}</p>
        </div>

        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <User size={12} strokeWidth={2.25} /> {t('profilePage.fields.gender', 'Gender')}
          </label>
          <p className={valueClass}>{toTitleCase(profile.gender) || '—'}</p>
        </div>

        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <Calendar size={12} strokeWidth={2.25} /> {t('profilePage.fields.dob', 'Date of Birth')}
          </label>
          <p className={valueClass}>{formatDate(profile.date_of_birth)}</p>
        </div>

        <div className={fieldGroupClass}>
          <label className={labelClass}>
            <Clock size={12} strokeWidth={2.25} /> {t('profilePage.fields.lastLogin', 'Last Login')}
          </label>
          <p className={valueClass}>{formatDateTime(profile.last_login)}</p>
        </div>

        <div className={`${fieldGroupClass} md:col-span-2`}>
          <label className={labelClass}>
            <MapPin size={12} strokeWidth={2.25} /> {t('profilePage.fields.workAddress', 'Address')}
          </label>
          <p className={valueClass}>{toTitleCase(profile.address) || '—'}</p>
        </div>
      </div>
    </motion.div>
  );
};
