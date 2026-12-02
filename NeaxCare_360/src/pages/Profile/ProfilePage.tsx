import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentUser, updateProfile, deleteProfileImage } from '../../api/profileApi';
import { UserProfile } from '../../types/profile';
import { ProfileHeader } from './components/ProfileHeader';
import { ProfileInformation } from './components/ProfileInformation';
import { ProfileForm } from './components/ProfileForm';
import { ProfileSkeleton } from './components/ProfileSkeleton';
import { PageHeader } from '@/components/layout/PageHeader';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { motion } from 'framer-motion';
import { Edit3, AlertCircle, RefreshCw } from 'lucide-react';
import { AxiosError } from 'axios';
import { useApp } from '@/context/AppContext';
import {
  clearLocalAvatarDataCache,
  extractProfileImagePath,
  fileToAvatarDataUrl,
  readLocalAvatarDataCacheForUser,
  writeLocalAvatarDataCache,
  writeProfileOverrideCache,
} from '@/utils/userProfileSync';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { currentUser, updateCurrentUserProfile } = useApp();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const applyProfile = (data: UserProfile) => {
    const next: UserProfile = {
      ...data,
      profile_image: extractProfileImagePath(data.profile_image),
    };
    const email = next.email || currentUser?.email;
    const cachedPhoto = readLocalAvatarDataCacheForUser(next.profile_image, email);
    setProfile(next);
    updateCurrentUserProfile({
      name: next.full_name,
      avatar: cachedPhoto || next.profile_image,
    });
    if (email) {
      writeProfileOverrideCache({
        email,
        full_name: next.full_name,
        profile_image: cachedPhoto || next.profile_image,
      });
    }
    if (cachedPhoto) {
      setPreviewImage(cachedPhoto);
    }
    return next;
  };

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await getCurrentUser();
      if (res && res.data) {
        applyProfile(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch profile', err);
      setError('Unable to load profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleUpdate = async (formData: FormData) => {
    try {
      setIsSaving(true);
      setError(null);
      const res = await updateProfile(formData);
      let next = res?.data;
      try {
        const fresh = await getCurrentUser();
        if (fresh?.data) {
          next = {
            ...next,
            ...fresh.data,
            profile_image:
              extractProfileImagePath(fresh.data.profile_image) ||
              extractProfileImagePath(next?.profile_image) ||
              null,
          };
        }
      } catch {
        // Keep the PUT payload if GET /auth/me is briefly stale.
      }
      if (next) {
        const saved = applyProfile(next);
        const uploaded = formData.get('profile_image');
        if (uploaded instanceof File) {
          try {
            const dataUrl = await fileToAvatarDataUrl(uploaded);
            writeLocalAvatarDataCache(
              saved.profile_image,
              dataUrl,
              saved.email || currentUser?.email,
            );
            setPreviewImage(dataUrl);
          } catch {
            // Keep the object-URL preview if thumbnail encoding fails.
          }
        }
        setIsEditing(false);
        toast.success('Profile updated successfully.');
      }
    } catch (err) {
      console.error('Failed to update profile', err);
      const axiosError = err as AxiosError;
      if (axiosError.response?.data) {
        const errorData = axiosError.response.data as any;
        if (errorData.detail && Array.isArray(errorData.detail)) {
            const firstError = errorData.detail[0];
            setError(firstError.msg || 'Validation failed.');
        } else {
            setError(errorData.message || 'Failed to update profile.');
        }
      } else {
        setError('Failed to update profile. Please try again.');
      }
      toast.error('Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteImage = async () => {
    try {
      setIsSaving(true);
      setError(null);
      const previousImage = profile?.profile_image;
      const res = await deleteProfileImage();
      toast.success(res?.message || 'Profile image removed successfully.');
      clearLocalAvatarDataCache(previousImage, profile?.email || currentUser?.email);
      await fetchProfile();
      setPreviewImage(null);
    } catch (err) {
      console.error('Failed to delete profile image', err);
      toast.error('Failed to remove profile image.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <ResponsiveLayout fullWidth padding="none" className="space-y-8 text-left">
        <ProfileSkeleton />
      </ResponsiveLayout>
    );
  }

  if (error && !profile) {
    return (
      <ResponsiveLayout fullWidth padding="none" className="space-y-8 text-left flex flex-col items-center justify-center min-h-[400px]">
        <AlertCircle size={48} className="text-rose-500 mb-4" />
        <p className="text-neutral-300 mb-4">{error}</p>
        <button 
          onClick={fetchProfile}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center gap-2"
        >
          <RefreshCw size={16} /> {t('common.retry', 'Retry')}
        </button>
      </ResponsiveLayout>
    );
  }

  if (!profile) return null;

  return (
    <ResponsiveLayout fullWidth padding="none" className="space-y-8 text-left">
      <div className="pt-2">
        <PageHeader title={t('profilePage.title', 'User Profile')} subtitle={t('profilePage.subtitle', 'Manage your personal information and preferences')} />
      </div>
      <div className="relative">
        <ProfileHeader profile={profile} previewImage={previewImage} />
        {!isEditing && (
          <div className="absolute top-16 right-4 sm:top-[auto] sm:bottom-4 sm:right-8 z-10">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-lg shadow-indigo-500/20"
            >
              <Edit3 size={14} /> {t('profilePage.editProfile', 'Edit Profile')}
            </button>
          </div>
        )}
      </div>

      {error && isEditing && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-semibold flex items-center gap-2"
        >
          <AlertCircle size={14} />
          <span>{error}</span>
        </motion.div>
      )}

      {isEditing ? (
        <ProfileForm 
          profile={profile} 
          onSubmit={handleUpdate} 
          onCancel={() => {
            setIsEditing(false);
            setPreviewImage(
              readLocalAvatarDataCacheForUser(profile.profile_image, profile.email) || null,
            );
            setError(null);
          }} 
          isSaving={isSaving}
          onImagePreview={setPreviewImage}
          onDeleteImage={handleDeleteImage}
        />
      ) : (
        <ProfileInformation profile={profile} />
      )}
    </ResponsiveLayout>
  );
};
