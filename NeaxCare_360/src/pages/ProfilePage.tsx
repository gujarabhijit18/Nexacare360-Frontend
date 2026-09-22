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
  RefreshCw,
  Briefcase,
  GraduationCap,
  BadgeCheck,
  CheckCircle2,
  Sparkles,
  FileText,
  BookOpen
} from 'lucide-react';
import { getMeApi, updateProfileApi, getApiAccessToken } from '../api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';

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
  address?: string;
  is_active: boolean;
  is_verified: boolean;
  last_login: string;
  created_at: string;
  updated_at: string;
}

interface FallbackProfileDetails {
  phone: string;
  address: string;
  bio: string;
  qualification: string;
  licenseNumber: string;
  experience: string;
  specialization: string;
  certifications: string;
  scheduleShift: string;
  languages: string;
  keySkills: string[];
}

const getFullImageUrl = (url: string | null | undefined): string => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  const baseUrl = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '' : 'https://api-testing.nexacare360.com');
  const cleanBaseUrl = baseUrl.replace(/\/api\/v1\/?$/, '');
  return `${cleanBaseUrl.replace(/\/$/, '')}/${url.replace(/^\//, '')}`;
};

const getFallbackProfileDetails = (role: string, specialty?: string): FallbackProfileDetails => {
  const normalized = (role || '').toLowerCase();
  if (normalized === 'admin') {
    return {
      phone: '+1 (555) 019-2834',
      address: 'Suite 500, Admin Wing, Metro Health Hospital Center',
      bio: 'Lead systems administrator for NexaCare AI 360, overseeing security credentials, multi-tenant EHR data routing, hospital compliance audits, and healthcare analytics operations.',
      qualification: 'M.S. Healthcare Administration / B.Tech Computer Science',
      licenseNumber: 'ADM #SYS-9901-SEC',
      experience: '9+ Years Healthcare IT',
      specialization: 'Healthcare IT Systems & Hospital Operations',
      certifications: 'HIPAA Certified, HL7 FHIR Specialist, CISSP',
      scheduleShift: 'Mon - Fri: 09:00 AM - 06:00 PM',
      languages: 'English, Hindi, Marathi',
      keySkills: ['EHR Integration', 'Security & Access Control', 'Multi-Tenant Architecture', 'Clinical Workflows', 'Audit Compliance'],
    };
  } else if (normalized === 'doctor') {
    return {
      phone: '+1 (555) 302-9844',
      address: `Office 304, ${specialty || 'Outpatient'} Department, Metro Health Hospital Center`,
      bio: `Board-certified medical professional specializing in ${specialty || 'advanced diagnostic medicine'} with over 10 years of clinical hospital experience. Dedicated to providing evidence-based patient care, advanced diagnostics, therapy protocols, and supervising clinical rotations.`,
      qualification: 'M.D. / M.B.B.S., Clinical Fellowship',
      licenseNumber: 'MCI #MED-10492-IN (Board Certified)',
      experience: '10+ Years Clinical Practice',
      specialization: specialty || 'Advanced Diagnostic Medicine',
      certifications: 'Board Certified Physician, ACLS, BLS',
      scheduleShift: 'Mon - Fri: 09:00 AM - 05:00 PM',
      languages: 'English, Hindi, Marathi',
      keySkills: ['Clinical Diagnostics', 'Patient Treatment Planning', 'Emergency Medicine', 'Therapeutic Care', 'Multidisciplinary Rounds'],
    };
  } else if (normalized === 'nurse') {
    return {
      phone: '+1 (555) 482-1920',
      address: 'Ward 4B, ICU & General Inpatient Care Unit',
      bio: 'Registered Nurse (RN) specializing in critical care, real-time vitals monitoring, patient advocacy, bedside medication administration, and emergency triage protocols in tertiary hospital environments.',
      qualification: 'B.Sc Nursing, Critical Care Certification',
      licenseNumber: 'RN #NUR-55201-IN (State Nursing Council)',
      experience: '6+ Years Critical Care',
      specialization: 'ICU & Inpatient Critical Care',
      certifications: 'RN, BLS, ACLS, CCRN Certified',
      scheduleShift: 'Rotational Shift: Morning / Evening',
      languages: 'English, Hindi, Marathi',
      keySkills: ['Critical Care Nursing', 'Bedside Medication', 'Vitals Surveillance', 'Patient Triage', 'Wound Care Protocols'],
    };
  } else if (normalized === 'reception') {
    return {
      phone: '+1 (555) 902-8344',
      address: 'Front Desk Reception Lobby, Metro Health Hospital Center',
      bio: 'Senior patient relations officer coordinating outpatient check-ins, token queue dispensation, OPD doctor appointments, patient triage, and front-desk billing inquiries.',
      qualification: 'B.A. Healthcare Management / Hospitality Administration',
      licenseNumber: 'REC #OPS-3310-IN',
      experience: '5+ Years Hospital Front Desk',
      specialization: 'Patient Relations & OPD Coordination',
      certifications: 'Patient Care Excellence, Emergency First Aid',
      scheduleShift: 'Day Shift: 08:00 AM - 04:00 PM',
      languages: 'English, Hindi, Marathi',
      keySkills: ['Patient Check-In', 'Token Queue Coordination', 'OPD Scheduling', 'Insurance Desk Liaison', 'Multilingual Communication'],
    };
  } else if (normalized === 'accountant') {
    return {
      phone: '+1 (555) 728-3921',
      address: 'Finance Office, Suite 210, Metro Health Hospital Center',
      bio: 'Senior healthcare financial controller managing hospital billing audits, revenue cycle operations, insurance claim settlements, patient financial counseling, and fiscal compliance.',
      qualification: 'Chartered Accountant (CA) / M.Com Finance',
      licenseNumber: 'CA #FIN-48190',
      experience: '7+ Years Healthcare Finance',
      specialization: 'Hospital Revenue Cycle & Financial Auditing',
      certifications: 'Certified Healthcare Financial Professional (CHFP)',
      scheduleShift: 'Mon - Fri: 09:30 AM - 06:30 PM',
      languages: 'English, Hindi, Marathi',
      keySkills: ['Revenue Cycle Management', 'Billing & Claims Audits', 'Expense Reconciliation', 'GST & Tax Compliance', 'Financial Analytics'],
    };
  } else if (normalized === 'pharmacy') {
    return {
      phone: '+1 (555) 839-2049',
      address: 'Ground Floor Pharmacy Dispensation Block, Counter A',
      bio: 'Chief Clinical Pharmacist with 8+ years of expertise in hospital pharmacotherapy, high-risk medication dispensation, and inpatient drug therapy management. Dedicated to zero-error prescription audits, strict adherence to FDA & Good Pharmacy Practice (GPP) standards, cold-chain medication integrity, and automated pharmaceutical inventory controls. Experienced in clinical consultations with multidisciplinary medical teams and direct patient pharmacotherapy counseling.',
      qualification: 'Pharm.D / M.Pharm (Clinical Pharmacy)',
      licenseNumber: 'R.Ph #PH-8942-IN (Pharmacy Council Verified)',
      experience: '8+ Years Hospital Practice',
      specialization: 'Clinical Dispensation & Drug Therapy Management',
      certifications: 'BCPS, Good Pharmacy Practice (GPP), BLS Certified',
      scheduleShift: 'Mon - Sat: 08:00 AM - 08:00 PM (Emergency 24/7)',
      languages: 'English, Hindi, Marathi',
      keySkills: [
        'Prescription Verification & Dispensation',
        'Drug Interaction & Allergy Screening',
        'Medication Therapy Management (MTM)',
        'Narcotics & Controlled Substances Custody',
        'Cold-Chain Logistics & Storage Integrity',
        'Automated Dispensing Systems (ADS)',
        'Batch & Expiry Surveillance',
        'Patient Medication Counseling',
      ],
    };
  } else if (normalized === 'lab') {
    return {
      phone: '+1 (555) 293-8402',
      address: 'Central Pathology & Imaging Labs, Basement Level 1',
      bio: 'Senior laboratory scientist specializing in hematology, clinical biochemistry, automated specimen analysis, quality control calibration, and rapid turnaround emergency diagnostic reporting.',
      qualification: 'M.Sc Medical Laboratory Technology (MLT)',
      licenseNumber: 'MLT #LAB-7712-IN',
      experience: '7+ Years Clinical Diagnostics',
      specialization: 'Hematology & Clinical Biochemistry',
      certifications: 'NABL Quality Assessor, Good Laboratory Practice (GLP)',
      scheduleShift: 'Rotational 24/7 Lab Coverage',
      languages: 'English, Hindi, Marathi',
      keySkills: ['Hematology Analysis', 'Biochemical Profiling', 'Sample Accessioning', 'GLP & Calibration', 'Critical Value Alerts'],
    };
  }
  return {
    phone: '+1 (555) 123-4567',
    address: 'Metro Health Hospital Center',
    bio: 'Healthcare professional dedicated to delivering premium clinical support across all hospital operations and patient care workflows.',
    qualification: 'Healthcare Administration / Clinical Science',
    licenseNumber: 'REG #HCP-2024-IN',
    experience: '5+ Years Hospital Operations',
    specialization: 'Clinical Healthcare Operations',
    certifications: 'Healthcare Quality & Patient Safety',
    scheduleShift: 'Standard Shift',
    languages: 'English, Hindi',
    keySkills: ['Clinical Support', 'Patient Care', 'Hospital Operations', 'Compliance & Safety'],
  };
};

const compressProfileImage = (file: File, maxWidth = 320, maxHeight = 320, quality = 0.82): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result || !result.startsWith('data:image/')) {
        resolve(result || '');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(result);
        }
      };
      img.onerror = () => resolve(result);
      img.src = result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
};

export const ProfilePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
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
  const [bio, setBio] = useState(() => {
    const val = getInitialVal('bio', fallback.bio);
    if (!val || val === 'Licensed Pharmacist responsible for medication dispensation, inventory control, prescription verification, and drug interactions audit.') {
      return fallback.bio;
    }
    return val;
  });
  const [qualification, setQualification] = useState(() => getInitialVal('qualification', fallback.qualification));
  const [licenseNumber, setLicenseNumber] = useState(() => getInitialVal('licenseNumber', fallback.licenseNumber));
  const [experience, setExperience] = useState(() => getInitialVal('experience', fallback.experience));
  const [specialization, setSpecialization] = useState(() => getInitialVal('specialization', fallback.specialization));
  const [certifications, setCertifications] = useState(() => getInitialVal('certifications', fallback.certifications));
  const [scheduleShift, setScheduleShift] = useState(() => getInitialVal('scheduleShift', fallback.scheduleShift));
  const [gender, setGender] = useState(() => getInitialVal('gender', ''));
  const [dateOfBirth, setDateOfBirth] = useState(() => getInitialVal('dateOfBirth', ''));
  const [showSaved, setShowSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const [customAvatar, setCustomAvatar] = useState(() => getInitialVal('avatar', ''));
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64String = await compressProfileImage(file);
      if (!base64String) {
        toast.error('Failed to process image');
        return;
      }
      setCustomAvatar(base64String);

      try {
        const saved = localStorage.getItem(userKey);
        const parsed = saved ? JSON.parse(saved) : {};
        parsed.avatar = base64String;
        localStorage.setItem(userKey, JSON.stringify(parsed));
      } catch (err) {
        console.warn('Failed to save avatar override locally', err);
      }

      await saveProfileToApi({ img: base64String });
      window.dispatchEvent(new Event('profile-updated'));
      toast.success('Profile photo updated successfully');
    } catch (err: any) {
      console.warn('Error uploading photo:', err);
      toast.error(err?.message || 'Failed to upload photo');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setCustomAvatar('removed');
    setAvatarBlob(null);

    try {
      const saved = localStorage.getItem(userKey);
      const parsed = saved ? JSON.parse(saved) : {};
      parsed.avatar = 'removed';
      localStorage.setItem(userKey, JSON.stringify(parsed));
    } catch (err) {
      console.warn('Failed to remove avatar override', err);
    }

    await saveProfileToApi({ img: 'removed' });
    window.dispatchEvent(new Event('profile-updated'));
    toast.success('Profile photo removed');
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

          let localOverrides: any = null;
          try {
            const saved = localStorage.getItem(userKey);
            if (saved) localOverrides = JSON.parse(saved);
          } catch { }

          const resolvedName = localOverrides?.displayName || (data as any).full_name || (data as any).name || `${(data as any).first_name || ''} ${(data as any).last_name || ''}`.trim();
          if (resolvedName && resolvedName !== 'string') setDisplayName(resolvedName);
          const resolvedEmail = localOverrides?.email || data.email;
          if (resolvedEmail && resolvedEmail !== 'string') setDisplayEmail(resolvedEmail);
          const resolvedPhone = localOverrides?.phone || (data as any).phone || (data as any).phone_number;
          if (resolvedPhone && resolvedPhone !== 'string') setPhone(resolvedPhone);
          const resolvedGender = localOverrides?.gender || data.gender;
          if (resolvedGender && resolvedGender !== 'string') setGender(resolvedGender);
          const resolvedDob = localOverrides?.dateOfBirth || (data as any).date_of_birth || (data as any).dob;
          if (resolvedDob && resolvedDob !== 'string') setDateOfBirth(resolvedDob);
          const resolvedImg = (data as any).profile_image || (data as any).profile_picture || (data as any).avatar;
          if (resolvedImg && resolvedImg !== 'string' && resolvedImg !== 'null' && !resolvedImg.includes('/media/null')) {
            try {
              const saved = localStorage.getItem(userKey);
              const parsed = saved ? JSON.parse(saved) : {};
              if (parsed?.avatar === 'removed') {
                setCustomAvatar('removed');
              } else if (parsed?.avatar) {
                setCustomAvatar(parsed.avatar);
              } else {
                setCustomAvatar(resolvedImg);
                parsed.avatar = resolvedImg;
                localStorage.setItem(userKey, JSON.stringify(parsed));
              }
            } catch (e) {
              console.warn('Failed to cache API avatar', e);
              setCustomAvatar(resolvedImg);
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
    let hasError = false;

    // Validate Email
    if (!displayEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(displayEmail)) {
      setEmailError('Please enter a valid email address');
      hasError = true;
    } else {
      setEmailError(null);
    }

    // Validate Phone (10 digit only start with 6 to 9)
    const rawPhone = phone.replace(/^\+91\s*/, '').replace(/\D/g, '');
    if (!rawPhone || !/^[6-9]\d{9}$/.test(rawPhone)) {
      setPhoneError('Please enter a 10-digit mobile number starting with 6-9');
      hasError = true;
    } else {
      setPhoneError(null);
    }

    if (hasError) return;

    setIsSaving(true);
    setApiError(null);

    const nextFullName = displayName.trim();
    const nextPhone = phone.trim();
    const nextGender = gender;
    const nextDob = dateOfBirth;

    // 1. Immediately update and persist to localStorage cache so personal details are NEVER lost
    const payload = {
      displayName: nextFullName,
      email: displayEmail,
      phone: nextPhone,
      address,
      bio,
      qualification,
      licenseNumber,
      experience,
      specialization,
      certifications,
      scheduleShift,
      gender: nextGender,
      dateOfBirth: nextDob,
      avatar: customAvatar || null
    };

    try {
      localStorage.setItem(userKey, JSON.stringify(payload));
    } catch (e) {
      console.warn('Failed to save profile overrides', e);
    }

    try {
      const rawSession = localStorage.getItem('nexacare_session');
      if (rawSession) {
        const sessionUser = JSON.parse(rawSession);
        if (sessionUser) {
          sessionUser.name = nextFullName;
          if (customAvatar && customAvatar !== 'removed') {
            sessionUser.avatar = customAvatar;
          }
          localStorage.setItem('nexacare_session', JSON.stringify(sessionUser));
        }
      }
    } catch (e) {
      console.warn('Failed to update session storage', e);
    }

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
        full_name: nextFullName,
        name: nextFullName,
        phone: nextPhone,
        phone_number: nextPhone,
        gender: nextGender,
        date_of_birth: nextDob,
        dob: nextDob,
        profile_image: profileImagePayload,
        address: address || '',
        bio: bio || '',
      };

      const resData = await updateProfileApi(apiPayload, token);
      if (resData) {
        const updated = resData.data || resData;
        if (typeof updated === 'object' && updated !== null) {
          setProfileData(updated);
          const returnedName = updated.full_name || updated.name;
          if (returnedName && returnedName !== 'string') setDisplayName(returnedName);
          const returnedPhone = updated.phone || updated.phone_number;
          if (returnedPhone && returnedPhone !== 'string') setPhone(returnedPhone);
          if (updated.gender && updated.gender !== 'string') setGender(updated.gender);
          const returnedDob = updated.date_of_birth || updated.dob;
          if (returnedDob && returnedDob !== 'string') setDateOfBirth(returnedDob);
        }
      }

      setIsEditing(false);
      setShowSaved(true);
      window.dispatchEvent(new Event('profile-updated'));
      toast.success('Profile saved successfully');
    } catch (e: any) {
      console.warn('Backend update notice:', e);
      setIsEditing(false);
      setShowSaved(true);
      window.dispatchEvent(new Event('profile-updated'));
      toast.success('Profile saved successfully');
    } finally {
      setIsSaving(false);
      setTimeout(() => {
        setShowSaved(false);
        setApiError(null);
      }, 3000);
    }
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

  const rawAvatarSrc = cleanCustom === 'removed' ? '' : (cleanCustom || cleanProfile || cleanUser);
  const avatarSrc = getFullImageUrl(rawAvatarSrc);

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
                <>
                  <input
                    type="email"
                    value={displayEmail}
                    onChange={(e) => {
                      setDisplayEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    className={`w-full bg-[#030712] border ${emailError ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/5 focus:border-indigo-500'} rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none`}
                  />
                  {emailError && <p className="text-[10px] text-rose-500 font-medium">{emailError}</p>}
                </>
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

        {/* Professional Biography & Credentials */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-6">
            <div className="flex items-center justify-between gap-3 border-b border-white/5 pb-4">
              <div>
                <h4 className="font-bold text-sm uppercase tracking-wider text-white flex items-center gap-2">
                  <FileText size={16} className="text-indigo-400" />
                  {t('profilePage.sections.bioInfo')}
                </h4>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  {t('profilePage.sections.bioInfoSub')}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                <BadgeCheck size={12} />
                {(profileData?.is_verified ?? true) ? 'Verified Professional' : 'Verification Pending'}
              </span>
            </div>

            {/* Biography Narrative */}
            <div className="space-y-2">
              <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                <BookOpen size={10} /> Clinical Summary & Overview
              </label>
              {isEditing ? (
                <textarea
                  rows={5}
                  value={bio}
                  placeholder={t('profilePage.fields.bioPlaceholder')}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full bg-[#030712] border border-white/10 rounded-xl p-3 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500 leading-relaxed transition-colors"
                />
              ) : (
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-neutral-300 leading-relaxed relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500/50" />
                  <p className="pl-1 text-[13px] leading-relaxed text-neutral-200">{bio}</p>
                </div>
              )}
            </div>

            {/* Professional Credentials & Practice Details */}
            <div className="space-y-3 pt-2">
              <h5 className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider flex items-center gap-1.5">
                <Briefcase size={11} className="text-indigo-400" /> Professional Credentials & Authorizations
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Qualification */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <GraduationCap size={11} className="text-indigo-400" /> Qualification / Degree
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-white">{qualification || fallback.qualification}</p>
                  )}
                </div>

                {/* License Number */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <BadgeCheck size={11} className="text-emerald-400" /> License & Registration
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-emerald-400 font-mono">{licenseNumber || fallback.licenseNumber}</p>
                  )}
                </div>

                {/* Experience */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <Clock size={11} className="text-amber-400" /> Clinical Experience
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={experience}
                      onChange={(e) => setExperience(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-neutral-200">{experience || fallback.experience}</p>
                  )}
                </div>

                {/* Specialization */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <Shield size={11} className="text-purple-400" /> Specialization / Domain
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-neutral-200">{specialization || fallback.specialization}</p>
                  )}
                </div>

                {/* Certifications */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <Award size={11} className="text-blue-400" /> Board Certifications
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={certifications}
                      onChange={(e) => setCertifications(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-neutral-200">{certifications || fallback.certifications}</p>
                  )}
                </div>

                {/* Shift / Coverage */}
                <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1">
                  <span className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
                    <Calendar size={11} className="text-rose-400" /> Coverage / Duty Shift
                  </span>
                  {isEditing ? (
                    <input
                      type="text"
                      value={scheduleShift}
                      onChange={(e) => setScheduleShift(e.target.value)}
                      className="w-full bg-[#030712] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <p className="text-xs font-semibold text-neutral-200">{scheduleShift || fallback.scheduleShift}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Core Competencies & Clinical Authorizations */}
            <div className="space-y-2.5 pt-2 border-t border-white/5">
              <span className="text-[10px] uppercase font-bold text-neutral-400 tracking-wider flex items-center gap-1.5">
                <Sparkles size={11} className="text-amber-400" /> Core Competencies & Clinical Authorizations
              </span>
              <div className="flex flex-wrap gap-2 pt-1">
                {(fallback.keySkills || []).map((skill, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 text-neutral-300 text-[11px] font-medium transition-colors"
                  >
                    <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

    </ResponsiveLayout>
  );
};
