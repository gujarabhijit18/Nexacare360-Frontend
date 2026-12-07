import React from 'react';
import { useTranslation } from 'react-i18next';
import { UserProfile } from '../../../types/profile';
import { User, Shield, Award } from 'lucide-react';
import { motion } from 'framer-motion';
import { toTitleCase } from '@/utils/formatDisplayText';
import { AuthenticatedAvatar } from '@/components/common/AuthenticatedAvatar';

interface ProfileHeaderProps {
  profile: UserProfile;
  previewImage?: string | null;
}

function resolveRoleTranslationKey(roleName?: string | null): string | null {
  const normalized = String(roleName || '').toLowerCase().replace(/[_-]+/g, ' ').trim();
  if (!normalized) return null;
  if (normalized === 'lab' || normalized.includes('lab tech')) return 'lab';
  if (normalized.includes('pharmac')) return 'pharmacy';
  if (normalized.includes('admin')) return 'admin';
  if (normalized.includes('doctor')) return 'doctor';
  if (normalized.includes('nurse')) return 'nurse';
  if (normalized.includes('reception')) return 'reception';
  if (normalized.includes('accountant')) return 'accountant';
  if (normalized.includes('housekeeping')) return 'housekeeping';
  if (normalized.includes('radiolog')) return 'radiology';
  return null;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({ profile, previewImage }) => {
  const { t } = useTranslation();
  const roleKey = resolveRoleTranslationKey(profile.role_name);
  const translatedRole = roleKey
    ? t(`roles.${roleKey}`, toTitleCase(profile.role_name) || 'Staff')
    : toTitleCase(profile.role_name) || t('profilePage.staff', 'Staff');

  const getInitials = (name: string) => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name[0].toUpperCase();
  };

  const displayImage = previewImage || profile.profile_image;
  const initialsFallback = (
    <div className="h-24 w-24 rounded-2xl bg-indigo-900/50 ring-4 ring-[#0b0f19] shadow-2xl flex items-center justify-center text-3xl font-bold text-indigo-300 uppercase">
      {getInitials(profile.full_name)}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-8 rounded-2xl border bg-[#0b0f19]/70 border-white/5 relative overflow-hidden"
    >
      <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-r from-indigo-600/20 via-purple-600/20 to-emerald-600/20" />

      <div className="relative flex flex-col sm:flex-row items-start sm:items-end gap-6 pt-16">
        <div className="relative">
          <AuthenticatedAvatar
            src={displayImage}
            alt={profile.full_name || 'Profile'}
            className="h-24 w-24 rounded-2xl object-cover ring-4 ring-[#0b0f19] shadow-2xl"
            cacheBust={profile.updated_at}
            fallback={initialsFallback}
          />
          <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-[#0b0f19] ${profile.is_active ? 'bg-emerald-500' : 'bg-rose-500'}`} />
        </div>

        <div className="flex-1">
          <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">
            {toTitleCase(profile.full_name) || 'User'}
          </h2>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-500/10 border border-neutral-500/20 text-neutral-300 text-[10px] font-mono font-bold uppercase tracking-wider">
              <User size={12} />
              {profile.user_code || 'N/A'}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold tracking-wider">
              <Shield size={12} />
              {translatedRole}
            </span>
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${profile.is_verified
                ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
              <Award size={12} />
              {profile.is_verified ? t('profilePage.verifiedProfessional', 'Verified') : t('profilePage.verificationPending', 'Pending Verification')}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
