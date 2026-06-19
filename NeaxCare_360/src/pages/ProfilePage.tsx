import React, { useState, useEffect } from 'react';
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
  Fingerprint,
  Calendar,
  AlertCircle,
  Plus,
  X
} from 'lucide-react';
import { getMeApi } from '../api/api';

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
  const { theme, currentUser, activeRole } = useApp();
  const userKey = `profile_override_${currentUser?.email || 'guest'}`;
  
  const fallback = getFallbackProfileDetails(activeRole, currentUser?.specialty);

  // Helper to load initial values from localStorage override if exists
  const getInitialVal = (key: string, defaultVal: string) => {
    try {
      const saved = localStorage.getItem(userKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed[key] !== undefined && parsed[key] !== null) return parsed[key];
      }
    } catch {}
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
      const token = localStorage.getItem('access_token') || '';
      if (!token) return;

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
        phone: nextPhone || '',
        gender: nextGender || '',
        date_of_birth: nextDob || '',
        profile_image: profileImagePayload
      };

      const response = await fetch('https://api-testing.nexacare360.com/api/v1/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(apiPayload)
      });

      if (response.ok) {
        const resData = await response.json();
        if (resData && resData.success && resData.data) {
          setProfileData(resData.data);
        }
      }
    } catch (err) {
      console.warn('Failed to save profile changes to backend API:', err);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      setCustomAvatar(base64String);

      // Save to localStorage immediately so it persists
      try {
        const saved = localStorage.getItem(userKey);
        const parsed = saved ? JSON.parse(saved) : {};
        parsed.avatar = base64String;
        localStorage.setItem(userKey, JSON.stringify(parsed));
      } catch (err) {
        console.warn('Failed to save avatar override', err);
      }

      // Sync with API immediately
      saveProfileToApi({ img: base64String });

      // Notify other components like Navbar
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

    // Sync with API immediately
    saveProfileToApi({ img: 'removed' });

    // Notify other components like Navbar
    window.dispatchEvent(new Event('profile-updated'));
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const token = localStorage.getItem('access_token') || '';
        const res = await getMeApi(token);
        if (res && res.success && res.data) {
          const data = res.data as any;
          setProfileData(data);
          
          // Only update UI states if no user-defined local storage override exists
          const hasLocal = localStorage.getItem(userKey);
          if (!hasLocal) {
            if (data.full_name && data.full_name !== 'string') setDisplayName(data.full_name);
            if (data.email && data.email !== 'string') setDisplayEmail(data.email);
            if (data.phone && data.phone !== 'string') setPhone(data.phone);
            if (data.gender && data.gender !== 'string') setGender(data.gender);
            if (data.date_of_birth && data.date_of_birth !== 'string') setDateOfBirth(data.date_of_birth);
            if (data.address && data.address !== 'string') setAddress(data.address);
            if (data.bio && data.bio !== 'string') setBio(data.bio);
            if (data.profile_image && data.profile_image !== 'string') {
              setCustomAvatar(data.profile_image);
              try {
                const saved = localStorage.getItem(userKey);
                const parsed = saved ? JSON.parse(saved) : {};
                if (!parsed.avatar) {
                  parsed.avatar = data.profile_image;
                  localStorage.setItem(userKey, JSON.stringify(parsed));
                }
              } catch (e) {
                console.warn('Failed to cache API avatar', e);
              }
              window.dispatchEvent(new Event('profile-updated'));
            }
          }
        } else {
          // Fall back gracefully if response doesn't have data
          console.warn('API returned success: false or empty data, using local session');
        }
      } catch (err: any) {
        console.warn('Error fetching profile from API, falling back to local session:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [userKey]);

  const handleSave = async () => {
    setIsEditing(false);
    setShowSaved(true);
    setApiError(null);
    setIsSaving(true);
    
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

    // Call API to save changes on backend
    try {
      const token = localStorage.getItem('access_token') || '';
      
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
        phone: phone || '',
        gender: gender || '',
        date_of_birth: dateOfBirth || '',
        profile_image: profileImagePayload
      };

      const response = await fetch('https://api-testing.nexacare360.com/api/v1/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(apiPayload)
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || `Server returned code ${response.status}`);
      }

      const resData = await response.json();
      if (resData && resData.success) {
        if (resData.data) {
          setProfileData(resData.data);
        }
      } else {
        throw new Error(resData.message || 'API response indicated failure');
      }
    } catch (e: any) {
      console.error('Failed to update profile via API:', e);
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
    if (!dateStr || dateStr === 'string') return 'N/A';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr || dateStr === 'string') return 'N/A';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="h-12 w-12 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
        <p className="text-sm font-semibold text-slate-400 animate-pulse">Loading Profile Details...</p>
      </div>
    );
  }

  const cleanCustom = customAvatar && customAvatar !== 'string' && customAvatar !== 'null' && !customAvatar.includes('/media/null') ? customAvatar : '';
  const cleanProfile = profileData?.profile_image && profileData.profile_image !== 'string' && profileData.profile_image !== 'null' && !profileData.profile_image.includes('/media/null') ? profileData.profile_image : '';
  const cleanUser = currentUser?.avatar && currentUser.avatar !== 'string' && currentUser.avatar !== 'null' && !currentUser.avatar.includes('/media/null') ? currentUser.avatar : '';
  
  const avatarSrc = cleanCustom === 'removed' ? '' : (cleanCustom || cleanProfile || cleanUser);

  return (
    <div className="space-y-8 text-left max-w-4xl">
      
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
              <div className="h-24 w-24 rounded-2xl bg-slate-800 ring-4 ring-[#0b0f19] shadow-2xl flex items-center justify-center text-slate-400">
                <User size={40} />
              </div>
            )}
            <span className={`absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-[#0b0f19] ${
              (profileData?.is_active ?? true) ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
            }`} />
          </div>

          <div className="flex-1">
            <h2 className="text-2xl font-heading font-extrabold text-white tracking-tight">{displayName || 'Dr. Guest'}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider">
                <Shield size={12} />
                {profileData?.role_name || getRoleLabel(activeRole)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
                <Hospital size={12} />
                {currentUser?.hospitalName || 'NexaCare Network'}
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                (profileData?.is_verified ?? true)
                  ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
                <Award size={12} />
                {(profileData?.is_verified ?? true) ? 'Verified Professional' : 'Verification Pending'}
              </span>
            </div>

            {/* Upload and Remove Photo Buttons */}
            <div className="flex items-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => document.getElementById('profile-photo-upload')?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all border border-slate-200 shadow-sm cursor-pointer"
              >
                <Plus size={14} className="text-slate-600" />
                Upload Photo
              </button>
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all border border-rose-100 shadow-sm cursor-pointer"
              >
                <X size={14} className="text-rose-600" />
                Remove Photo
              </button>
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
          <span>Profile updated successfully on EHR network.</span>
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
          <h4 className="font-bold text-sm uppercase tracking-wider text-white">Personal Information</h4>
          
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><User size={10} /> Full Name</label>
              {isEditing ? (
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm font-semibold text-white">{displayName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><Mail size={10} /> Email Address</label>
              {isEditing ? (
                <input
                  type="email"
                  value={displayEmail}
                  onChange={(e) => setDisplayEmail(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{displayEmail}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><Phone size={10} /> Phone Number</label>
              {isEditing ? (
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{phone || 'Not specified'}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><User size={10} /> Gender</label>
              {isEditing ? (
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              ) : (
                <p className="text-sm text-slate-300 capitalize">{gender || 'Not specified'}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><Calendar size={10} /> Date of Birth</label>
              {isEditing ? (
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{formatDate(dateOfBirth)}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[9px] uppercase font-bold text-slate-400 flex items-center gap-1.5"><MapPin size={10} /> Office Address</label>
              {isEditing ? (
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              ) : (
                <p className="text-sm text-slate-300">{address}</p>
              )}
            </div>
          </div>
        </div>

        {/* Bio & Credentials */}
        <div className="space-y-6">
          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Professional Biography</h4>
            {isEditing ? (
              <textarea
                rows={4}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[#030712] border border-white/5 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed">{bio}</p>
            )}
          </div>

          <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">Access Credentials</h4>
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Fingerprint size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Security Clearance</span>
                    <span className="text-[9px] text-slate-400 font-mono">
                      {profileData?.user_code && profileData.user_code !== 'string' ? `Code: ${profileData.user_code}` : 'Level 5 — Full EHR Access'}
                    </span>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                  (profileData?.is_active ?? true)
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                }`}>
                  {(profileData?.is_active ?? true) ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Clock size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Last Login Session</span>
                    <span className="text-[9px] text-slate-400 font-mono">
                      {profileData?.last_login ? formatDateTime(profileData.last_login) : 'Active since 07:00 AM Today'}
                    </span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-[9px] font-bold">Online</span>
              </div>
              
              <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Shield size={16} className="text-indigo-400" />
                  <div>
                    <span className="text-xs font-bold text-white block">Two-Factor Auth</span>
                    <span className="text-[9px] text-slate-400 font-mono">TOTP via Authenticator App</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold">Enabled</span>
              </div>

              {profileData?.created_at && (
                <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Calendar size={16} className="text-indigo-400" />
                    <div>
                      <span className="text-xs font-bold text-white block">Profile Created At</span>
                      <span className="text-[9px] text-slate-400 font-mono">{formatDateTime(profileData.created_at)}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-slate-400 text-[9px] font-bold">Record</span>
                </div>
              )}

              {profileData?.updated_at && (
                <div className="p-3 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Clock size={16} className="text-indigo-400" />
                    <div>
                      <span className="text-xs font-bold text-white block">Profile Updated At</span>
                      <span className="text-[9px] text-slate-400 font-mono">{formatDateTime(profileData.updated_at)}</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-slate-400 text-[9px] font-bold">Sync</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
