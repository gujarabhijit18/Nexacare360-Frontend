import api from './api';
import { GetMeResponse, UpdateProfileResponse } from '../types/profile';

export const getCurrentUser = async (): Promise<GetMeResponse> => {
  const response = await api.get('/auth/me');
  return response.data;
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
  return response.data;
};

export const deleteProfileImage = async (): Promise<any> => {
  const response = await api.delete('/auth/profile/image');
  return response.data;
};
