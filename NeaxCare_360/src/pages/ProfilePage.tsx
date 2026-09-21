import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeAppLanguage } from '@/i18n';
import { useApp } from '../context/AppContext';
import { ROLE_LABELS } from '../data/roles';
import { motion } from 'framer-motion';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Shield,
  Hospital,
  Clock,
  Camera,
  Check,
  Edit3,
  Award,
  Calendar,
  AlertCircle,
  Plus,
  X,
  RefreshCw
} from 'lucide-react';
import { getMeApi, updateProfileApi, getApiAccessToken } from '../api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

interface ProfileData {
  id: number;
  user_code: string;
  full_name: string;
  email: string;
  phone: string;
  role_id: number;
  role_name: string;
  profile_image: string;
  gender: string;
  date_of_birth: string;
  is_active: boolean;
  is_verified: boolean;
  last_login: string;
  created_at: string;
  updated_at: string;
}

const getFallbackProfileDetails = (role: string, specialty?: string) => {
  const normalized = (role || '').toLowerCase();
  if (normalized === 'admin') {
    return {
      phone: '+1 (555) 019-2834',
      address: 'Suite 500, Admin Wing, Metro Health Hospital Center',
      bio: 'Lead systems administrator for NexaCare AI 360, overseeing security credentials, multi-tenant EHR data routing, and clinical operations.',
    };
  } else if (normalized === 'doctor') {
    return {
      phone: '+1 (555) 302-9844',
      address: `Office 304, ${specialty || 'Outpatient'} Department, Metro Health Hospital Center`,
      bio: `Board-certified medical professional specializing in ${specialty || 'advanced diagnostic medicine'}. Dedicated to providing evidence-based clinical care and supervising student rotations.`,
    };
  } else if (normalized === 'nurse') {
    return {
      phone: '+1 (555) 482-1920',
      address: 'Ward 4B, ICU & General Inpatient Care Unit',
      bio: 'Registered Nurse (RN) specializing in critical care, vitals monitoring, patient advocacy, and bedside medication administration.',
    };
  } else if (normalized === 'reception') {
    return {
      phone: '+1 (555) 902-8344',
      address: 'Front Desk Reception Lobby, Metro Health Hospital Center',
      bio: 'Patient relations lead coordinating outpatient check-ins, token queue management, billing inquiries, and specialist schedules.',
    };
  } else if (normalized === 'accountant') {
    return {
      phone: '+1 (555) 728-3921',
      address: 'Finance Office, Suite 210, Metro Health Hospital Center',
      bio: 'Senior financial analyst managing hospital billing audits, revenue cycle operations, claim settlements, and expense tracking.',
    };
  } else if (normalized === 'pharmacy') {
    return {
      phone: '+1 (555) 839-2049',
      address: 'Ground Floor Pharmacy Dispensation Desk',
      bio: 'Licensed Pharmacist responsible for medication dispensation, inventory control, prescription verification, and drug interactions audit.',
    };
  } else if (normalized === 'lab') {
    return {
      phone: '+1 (555) 293-8402',
      address: 'Central Pathology & Imaging Labs, Basement Level 1',
      bio: 'Laboratory technician specializing in hematology, clinical chemistry, sample processing, and rapid diagnostics reports.',
    };
  }
  return {
    phone: '+1 (555) 123-4567',
    address: 'Metro Health Hospital Center',
    bio: 'Healthcare professional dedicated to delivering premium clinical support across all system segments.',
  };
};

export const ProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { theme, currentUser, activeRole } = useApp();
  const userKey = `profile_override_${currentUser?.email || 'guest'}`;

  const dateLocale = useMemo(() => {
    const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
    if (lang === 'hi') return 'hi-IN';
    if (lang === 'mr') return 'mr-IN';
    return 'en-IN';
  }, [i18n.language, i18n.resolvedLanguage]);

  const fallback = getFallbackProfileDetails(activeRole, currentUser?.specialty);

  // Helper to load initial values from localStorage override if exists
  const getInitialVal = (key: string, defaultVal: string) => {
    try {
      const saved = localStorage.getItem(userKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed[key] !== undefined && parsed[key] !== null) return parsed[key];
      }
    } catch { }
    return defaultVal;
  };

  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState(() => getInitialVal('displayName', currentUser?.name || ''));
  const [displayEmail, setDisplayEmail] = useState(() => getInitialVal('email', currentUser?.email || ''));
  const [phone, setPhone] = useState(() => getInitialVal('phone', fallback.phone));
  const [address, setAddress] = useState(() => getInitialVal('address', fallback.address));
  const [bio, setBio] = useState(() => getInitialVal('bio', fallback.bio));
  const [gender, setGender] = useState(() => getInitialVal('gender', ''));
  const [dateOfBirth, setDateOfBirth] = useState(() => getInitialVal('dateOfBirth', ''));
  const [showSaved, setShowSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [customAvatar, setCustomAvatar] = useState(() => getInitialVal('avatar', ''));

  const [profileData, setProfileData] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const saveProfileToApi = async (updatedFields: {
    name?: string;
    phoneNum?: string;
    userGender?: string;
    dob?: string;
    img?: string;
  }) => {
    try {
      const token = getApiAccessToken() || localStorage.getItem('access_token') || '';

      const nextName = updatedFields.name !== undefined ? updatedFields.name : displayName;
      const nextPhone = updatedFields.phoneNum !== undefined ? updatedFields.phoneNum : phone;
      const nextGender = updatedFields.userGender !== undefined ? updatedFields.userGender : gender;
      const nextDob = updatedFields.dob !== undefined ? updatedFields.dob : dateOfBirth;
      const nextImgRaw = updatedFields.img !== undefined ? updatedFields.img : customAvatar;

      let profileImagePayload = '';
      if (nextImgRaw === 'removed') {
        profileImagePayload = '';
      } else if (nextImgRaw) {
        profileImagePayload = nextImgRaw;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      } else if (currentUser?.avatar) {
        profileImagePayload = currentUser.avatar;
      }

      const apiPayload = {
        full_name: nextName,
        name: nextName,
        phone: nextPhone || '',
        phone_number: nextPhone || '',
        gender: nextGender || '',
        date_of_birth: nextDob || '',
        dob: nextDob || '',
        profile_image: profileImagePayload,
        address: address || '',
        bio: bio || '',
      };

      const resData = await updateProfileApi(apiPayload, token);
      if (resData) {
        const rawUpdated = resData.data || resData;
        setProfileData(rawUpdated);
      }
    } catch (err) {
      console.warn('Failed to save profile changes to PUT /api/v1/auth/profile:', err);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setCustomAvatar(base64String);

      try {
        const saved = localStorage.getItem(userKey);
        const parsed = saved ? JSON.parse(saved) : {};
        parsed.avatar = base64String;
        localStorage.setItem(userKey, JSON.stringify(parsed));
      } catch (err) {
        console.warn('Failed to save avatar override', err);
      }

      saveProfileToApi({ img: base64String });
      window.dispatchEvent(new Event('profile-updated'));
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setCustomAvatar('removed');

    try {
      const saved = localStorage.getItem(userKey);
      const parsed = saved ? JSON.parse(saved) : {};
      parsed.avatar = 'removed';
      localStorage.setItem(userKey, JSON.stringify(parsed));
    } catch (err) {
      console.warn('Failed to remove avatar override', err);
    }

    saveProfileToApi({ img: 'removed' });
    window.dispatchEvent(new Event('profile-updated'));
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const token = getApiAccessToken() || localStorage.getItem('access_token') || '';
        const res = await getMeApi(token);
        if (res) {
          let rawData: any = res;
          if (rawData && rawData.data && typeof rawData.data === 'object') {
            rawData = rawData.data;
          }
          if (rawData && rawData.data && typeof rawData.data === 'object') {
            rawData = rawData.data;
          }
          const data = rawData as ProfileData;
          setProfileData(data);

          const resolvedName = (data as any).full_name || (data as any).name || `${(data as any).first_name || ''} ${(data as any).last_name || ''}`.trim();
          if (resolvedName && resolvedName !== 'string') setDisplayName(resolvedName);
          if (data.email && data.email !== 'string') setDisplayEmail(data.email);
          const resolvedPhone = (data as any).phone || (data as any).phone_number;
          if (resolvedPhone && resolvedPhone !== 'string') setPhone(resolvedPhone);
          if (data.gender && data.gender !== 'string') setGender(data.gender);
          const resolvedDob = (data as any).date_of_birth || (data as any).dob;
          if (resolvedDob && resolvedDob !== 'string') setDateOfBirth(resolvedDob);
          const resolvedImg = (data as any).profile_image || (data as any).profile_picture || (data as any).avatar;
          if (resolvedImg && resolvedImg !== 'string' && resolvedImg !== 'null' && !resolvedImg.includes('/media/null')) {
            setCustomAvatar(resolvedImg);
            try {
              const saved = localStorage.getItem(userKey);
              const parsed = saved ? JSON.parse(saved) : {};
              if (!parsed.avatar) {
                parsed.avatar = resolvedImg;
                localStorage.setItem(userKey, JSON.stringify(parsed));
              }
            } catch (e) {
              console.warn('Failed to cache API avatar', e);
            }
            window.dispatchEvent(new Event('profile-updated'));
          }
        }
      } catch (err: any) {
        console.warn('Error fetching profile from GET /api/v1/auth/me or /auth/profile:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [userKey]);

  const handleSave = async () => {
    setIsSaving(true);
    setApiError(null);

    try {
      const token = getApiAccessToken() || localStorage.getItem('access_token') || '';

      let profileImagePayload = '';
      if (customAvatar === 'removed') {
        profileImagePayload = '';
      } else if (customAvatar) {
        profileImagePayload = customAvatar;
      } else if (profileData?.profile_image && profileData.profile_image !== 'string') {
        profileImagePayload = profileData.profile_image;
      } else if (currentUser?.avatar) {
        profileImagePayload = currentUser.avatar;
      }

      const apiPayload = {
        full_name: displayName,
        name: displayName,
        phone: phone || '',
        phone_number: phone || '',
        gender: gender || '',
        date_of_birth: dateOfBirth || '',
        dob: dateOfBirth || '',
        profile_image: profileImagePayload,
        address: address || '',
        bio: bio || '',
      };

      const resData = await updateProfileApi(apiPayload, token);
      if (resData) {
        const updated = resData.data || resData;
        setProfileData(updated);
        const nextFullName = updated.full_name || updated.name;
        if (nextFullName) setDisplayName(nextFullName);
        const nextPhone = updated.phone || updated.phone_number;
        if (nextPhone) setPhone(nextPhone);
        if (updated.gender) setGender(updated.gender);
        const nextDob = updated.date_of_birth || updated.dob;
        if (nextDob) setDateOfBirth(nextDob);
      }

      // Always persist to localStorage as cache/fallback
      try {
        const payload = {
          displayName,
          email: displayEmail,
          phone,
          address,
          bio,
          gender,
          dateOfBirth,
          avatar: customAvatar || null
        };
        localStorage.setItem(userKey, JSON.stringify(payload));
      } catch (e) {
        console.warn('Failed to save profile overrides', e);
      }

      setIsEditing(false);
      setShowSaved(true);
      window.dispatchEvent(new Event('profile-updated'));
    } catch (e: any) {
      console.error('Failed to update profile via PUT /api/v1/auth/profile:', e);
      setApiError(e.message || 'Failed to update profile on backend. Saved locally.');
    } finally {
      setIsSaving(false);
    }

    setTimeout(() => {
      setShowSaved(false);
      setApiError(null);
    }, 3000);
  };

  const getRoleLabel = (role: string) =>
    ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role.charAt(0).toUpperCase() + role.slice(1);

  const formatDate = (dateStr?: string) => {
    if (!dateStr || dateStr === 'string') return '—';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString(dateLocale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="h-12 w-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
        <p className="text-sm font-semibold text-neutral-400 animate-pulse">{t('profilePage.loading')}</p>
      </div>
    );
  }

  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanProfile = profileData?.profile_image && profileData.profile_image !== 'string' && profileData.profile_image !== 'null' && !profileData.profile_image.includes('/media/null') ? profileData.profile_image : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';

  const avatarSrc = cleanCustom === 'removed' ? '' : (cleanCustom || cleanProfile || cleanUser);

  return (
    <ResponsiveLayout fullWidth padding="none" className="space-y-8 text-left">

      {/* Profile Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-8 rounded-2xl border bg-[#0b0f19]/70 border-white/5 relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-r from-indigo-600/20 via-purple-600/20 to-emerald-600/20" />

        <div className="relative flex flex-col sm:flex-row items-start sm:items-end gap-6 pt-16">
          <div className="relative group">
            <input
              type="file"
              id="profile-photo-upload"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            {avatarSrc && avatarSrc !== 'removed' ? (
              <img
                src={avatarSrc}
                alt="Profile"
                className="h-24 w-24 rounded-2xl object-cover ring-4 ring-[#0b0f19] shadow-2xl"
              />
            ) : (
              <div className="h-24 w-24 rounded-2xl bg-neutral-800 ring-4 ring-[#0b0f19] shadow-2xl flex items-center justify-center text-neutral-400">
                <User size={40} />
              </div>
            )}
            <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-[#0b0f19] ${(profileData?.is_active ?? true) ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
              }`} />
          </div>

          <div className="flex-1">
            <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">{displayName || 'Dr. Guest'}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              {profileData?.user_code && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-500/10 border border-neutral-500/20 text-neutral-300 text-[10px] font-mono font-bold uppercase tracking-wider">
                  <User size={12} />
                  {profileData.user_code}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider">
                <Shield size={12} />
                {profileData?.role_name || getRoleLabel(activeRole)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                <Hospital size={12} />
                {currentUser?.hospitalName || 'NexaCare Network'}
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${(profileData?.is_verified ?? true)
                ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                }`}>
                <Award size={12} />
                {(profileData?.is_verified ?? true) ? t('profilePage.verifiedProfessional') : t('profilePage.verificationPending')}
              </span>
            </div>

            {/* Photo & Edit Profile Action Buttons */}
            <div className="flex items-center gap-2 mt-4 flex-wrap">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer sm:ml-auto"
                >
                  <Edit3 size={14} />
                  {t('profilePage.editProfile')}
                </button>
              ) : (
                <div className="flex items-center gap-2 flex-wrap sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => document.getElementById('profile-photo-upload')?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-all border border-neutral-200 shadow-sm cursor-pointer"
                  >
                    <Plus size={14} className="text-neutral-600" />
                    {t('profilePage.uploadPhoto')}
                  </button>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all border border-rose-100 shadow-sm cursor-pointer"
                  >
                    <X size={14} className="text-rose-600" />
                    {t('profilePage.removePhoto')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} />}
                    {isSaving ? t('profilePage.saving') : t('profilePage.saveChanges')}
                  </button>
                </div>
              )}
            </div>
          </div>


        </div>
      </motion.div>

      {showSaved && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold flex items-center gap-2"
        >
          <Check size={14} />
          <span>{t('profilePage.profileUpdated')}</span>
        </motion.div>
      )}

      {apiError && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-semibold flex items-center gap-2"
        >
          <AlertCircle size={14} />
          <span>{apiError}</span>
        </motion.div>
      )}

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Personal Information */}
        <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white">{t('profilePage.sections.personalInfo')}</h4>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><User size={10} /> {t('profilePage.fields.fullName')}</label>
              {isEditing ? (
                <input
                  type="text"
                  value={displayName}
                  placeholder={t('profilePage.fields.fullNamePlaceholder')}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm font-semibold text-white">{displayName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><Mail size={10} /> {t('profilePage.fields.email')}</label>
              {isEditing ? (
                <input
                  type="email"
                  value={displayEmail}
                  onChange={(e) => setDisplayEmail(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-neutral-300">{displayEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><Phone size={10} /> {t('profilePage.fields.phone')}</label>
              {isEditing ? (
                <input
                  type="text"
                  value={phone}
                  placeholder={t('profilePage.fields.phonePlaceholder')}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-neutral-300">{phone || '—'}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><User size={10} /> {t('profilePage.fields.gender')}</label>
              {isEditing ? (
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">{t('profilePage.fields.genderSelect')}</option>
                  <option value="Male">{t('profilePage.fields.genderMale')}</option>
                  <option value="Female">{t('profilePage.fields.genderFemale')}</option>
                  <option value="Other">{t('profilePage.fields.genderOther')}</option>
                </select>
              ) : (
                <p className="text-sm text-neutral-300 capitalize">{gender || '—'}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><Calendar size={10} /> {t('profilePage.fields.dob')}</label>
              {isEditing ? (
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-neutral-300">{formatDate(dateOfBirth)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5"><MapPin size={10} /> {t('profilePage.fields.workAddress')}</label>
              {isEditing ? (
                <input
                  type="text"
                  value={address}
                  placeholder={t('profilePage.fields.workAddressPlaceholder')}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-neutral-300">{address}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bio & Credentials */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">{t('profilePage.sections.bioInfo')}</h4>
            {isEditing ? (
              <textarea
                rows={4}
                value={bio}
                placeholder={t('profilePage.fields.bioPlaceholder')}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl p-3 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
              />
            ) : (
              <p className="text-xs text-neutral-400 leading-relaxed">{bio}</p>
            )}
          </div>

        </div>
      </div>

    </ResponsiveLayout>
  );
};
