import api from '@/api/api';
import { UserSettings, UserSettingsUpdate, AppointmentSettings, AppointmentSettingsUpdate, BillingSettings, BillingSettingsUpdate } from '@/types/settings';

export const getUserSettings = async (userId: string | number): Promise<UserSettings> => {
  const response = await api.get(`/settings/user/${userId}`);
  return response.data;
};

export const updateUserSettings = async (userId: string | number, payload: UserSettingsUpdate): Promise<UserSettings> => {
  const response = await api.patch(`/settings/user/${userId}`, payload);
  return response.data;
};

export const getAppointmentSettings = async (hospitalId: string | number): Promise<AppointmentSettings> => {
  const response = await api.get(`/settings/appointments/${hospitalId}`);
  return response.data;
};

export const updateAppointmentSettings = async (hospitalId: string | number, payload: AppointmentSettingsUpdate): Promise<AppointmentSettings> => {
  const response = await api.put(`/settings/appointments/${hospitalId}`, payload);
  return response.data;
};

export const getBillingSettings = async (hospitalId: string | number): Promise<BillingSettings> => {
  const response = await api.get(`/settings/billing/${hospitalId}`);
  return response.data;
};

export const updateBillingSettings = async (hospitalId: string | number, payload: BillingSettingsUpdate): Promise<BillingSettings> => {
  const response = await api.patch(`/settings/billing/${hospitalId}`, payload);
  return response.data;
};
