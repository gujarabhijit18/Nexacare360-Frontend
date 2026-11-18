import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { UserProfile } from '../../../types/profile';
import { User, Mail, Phone, Calendar, MapPin, Camera, Trash2, Check, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface ProfileFormProps {
  profile: UserProfile;
  onSubmit: (formData: FormData) => Promise<void>;
  onCancel: () => void;
  isSaving: boolean;
  onImagePreview: (url: string | null) => void;
  onDeleteImage: () => void;
}

export const ProfileForm: React.FC<ProfileFormProps> = ({ profile, onSubmit, onCancel, isSaving, onImagePreview, onDeleteImage }) => {
  const { t } = useTranslation();
  const [fullName, setFullName] = useState(profile.full_name || '');
  const [email, setEmail] = useState(profile.email || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [gender, setGender] = useState(profile.gender || '');
  const [dob, setDob] = useState(profile.date_of_birth || '');
  const [address, setAddress] = useState(profile.address || '');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      onImagePreview(null);
    };
  }, [onImagePreview]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrors(prev => ({ ...prev, image: 'Image size should be less than 5MB' }));
        return;
      }
      setSelectedImage(file);
      const url = URL.createObjectURL(file);
      onImagePreview(url);
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!fullName.trim()) newErrors.fullName = 'Full Name is required';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Valid Email is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const formData = new FormData();
    formData.append('full_name', fullName.trim());
    formData.append('email', email.trim());
    formData.append('phone', phone.trim());
    formData.append('gender', gender);
    if (dob) formData.append('date_of_birth', dob);
    formData.append('address', address.trim());
    
    if (selectedImage) {
      formData.append('profile_image', selectedImage);
    }

    onSubmit(formData);
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit}
      className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-6"
    >
      <div className="flex justify-between items-center">
        <h4 className="font-bold text-sm uppercase tracking-wider text-white">{t('profilePage.editProfile', 'Edit Profile')}</h4>
        
        <div className="flex items-center gap-2">
          {profile.profile_image && (
            <button
              type="button"
              onClick={onDeleteImage}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold transition-all border border-rose-500/20 cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} /> {t('profilePage.removePhoto', 'Remove Photo')}
            </button>
          )}
          <div className="relative overflow-hidden group inline-block">
              <input 
                  type="file" 
                  accept="image/jpeg,image/png,image/webp" 
                  onChange={handleImageChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
                  id="profile-image-upload"
                  disabled={isSaving}
              />
              <label htmlFor="profile-image-upload" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-xs font-bold transition-all border border-indigo-500/20 cursor-pointer">
                  <Camera size={14} /> {t('profilePage.changePhoto', 'Change Photo')}
              </label>
          </div>
        </div>
      </div>

      {errors.image && <p className="text-[10px] text-rose-500 font-medium">{errors.image}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <User size={10} /> {t('profilePage.fields.fullName', 'Full Name')} <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            className={`w-full bg-[#030712] border ${errors.fullName ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/5 focus:border-indigo-500'} rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none`}
          />
          {errors.fullName && <p className="text-[10px] text-rose-500 font-medium">{errors.fullName}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <Mail size={10} /> {t('profilePage.fields.email', 'Email')} <span className="text-rose-500">*</span>
          </label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className={`w-full bg-[#030712] border ${errors.email ? 'border-rose-500/50 focus:border-rose-500' : 'border-white/5 focus:border-indigo-500'} rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none`}
          />
          {errors.email && <p className="text-[10px] text-rose-500 font-medium">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <Phone size={10} /> {t('profilePage.fields.phone', 'Phone')}
          </label>
          <input
            type="text"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            className="w-full bg-[#030712] border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <User size={10} /> {t('profilePage.fields.gender', 'Gender')}
          </label>
          <select
            value={gender}
            onChange={e => setGender(e.target.value)}
            className="w-full bg-[#030712] border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none"
          >
            <option value="">{t('profilePage.fields.genderSelect', 'Select Gender')}</option>
            <option value="Male">{t('profilePage.fields.genderMale', 'Male')}</option>
            <option value="Female">{t('profilePage.fields.genderFemale', 'Female')}</option>
            <option value="Other">{t('profilePage.fields.genderOther', 'Other')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <Calendar size={10} /> {t('profilePage.fields.dob', 'Date of Birth')}
          </label>
          <input
            type="date"
            value={dob}
            onChange={e => setDob(e.target.value)}
            className="w-full bg-[#030712] border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label className="text-[9px] uppercase font-bold text-neutral-400 flex items-center gap-1.5">
            <MapPin size={10} /> {t('profilePage.fields.workAddress', 'Address')}
          </label>
          <textarea
            value={address}
            onChange={e => setAddress(e.target.value)}
            rows={3}
            className="w-full bg-[#030712] border border-white/5 focus:border-indigo-500 rounded-xl px-3 py-2 text-sm text-neutral-200 focus:outline-none resize-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-200 dark:border-white/10">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-sm font-semibold border border-neutral-300 dark:border-white/10 shadow-xs hover:shadow-sm transition-all disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          {t('profilePage.cancel', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-semibold shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed active:scale-[0.98]"
        >
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          {isSaving ? t('profilePage.saving', 'Saving...') : t('profilePage.saveChanges', 'Save Changes')}
        </button>
      </div>
    </motion.form>
  );
};
