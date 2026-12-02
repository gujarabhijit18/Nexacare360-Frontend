import api from './api';
import { GetMeResponse, UpdateProfileResponse, UserProfile } from '../types/profile';
import { extractProfileImagePath } from '@/utils/userProfileSync';

function normalizeProfileResponse(payload: any): GetMeResponse {
  const envelope =
    payload && typeof payload === 'object' && (payload.data !== undefined || payload.success !== undefined)
      ? payload
      : { success: true, message: '', data: payload };

  const raw = envelope.data?.user && typeof envelope.data.user === 'object'
    ? envelope.data.user
    : envelope.data;

  if (!raw || typeof raw !== 'object') {
    return envelope as GetMeResponse;
  }

  const image =
    extractProfileImagePath(raw.profile_image) ??
    extractProfileImagePath(raw.profileImage) ??
    extractProfileImagePath(raw.avatar);

  return {
    success: envelope.success ?? true,
    message: envelope.message ?? '',
    data: {
      ...(raw as UserProfile),
      profile_image: image,
    },
  };
}

export const getCurrentUser = async (): Promise<GetMeResponse> => {
  const response = await api.get('/auth/me');
  return normalizeProfileResponse(response.data);
};

export const updateProfile = async (formData: FormData): Promise<UpdateProfileResponse> => {
  const response = await api.put('/auth/profile', formData, {
    transformRequest: [(data, headers) => {
      if (headers) {
        delete headers['Content-Type'];
        delete headers['content-type'];
      }
      return data;
    }]
  });
  return normalizeProfileResponse(response.data);
};

export const deleteProfileImage = async (): Promise<any> => {
  const response = await api.delete('/auth/profile/image');
  return response.data;
};
