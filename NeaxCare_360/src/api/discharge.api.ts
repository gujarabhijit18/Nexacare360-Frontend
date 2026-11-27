import axios from 'axios';
import { getApiAccessToken, getApiErrorMessage } from './api';
import {
  ApiResponse,
  ActiveDischarge,
  ActiveDischargesApiResponse,
  ClearanceStatus,
  FinalBill,
  GatePass,
  InitiateDischargePayload,
  ClearPharmacyPayload,
  GenerateFinalBillPayload,
  ClearBillingPayload,
  ClearPaymentPayload,
  FinalBillListItem,
  FinalBillListResponse,
  FinalBillsApiData,
  FinalBillsParams,
} from '@/types/discharge';

/** Match `api.js` so dev traffic uses the Vite `/api` proxy (same as Swagger via backend). */
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  'https://api-testing.nexacare360.com//api/v1';

// Create axios instance with auth
const createDischargeApi = () => {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 20000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use((config) => {
    const token = getApiAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const isPatientPath =
      typeof window !== 'undefined' && /^\/patient(\/|$)/.test(window.location.pathname);
    if (isPatientPath && !config.headers['X-Hospital-Id']) {
      const storedHospitalId =
        localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId');
      if (storedHospitalId && /^\d+$/.test(storedHospitalId.trim())) {
        config.headers['X-Hospital-Id'] = storedHospitalId.trim();
      }
    }
    return config;
  });

  return instance;
};

const dischargeApi = createDischargeApi();

const handleApiResponse = async <T>(
  requestFn: () => Promise<any>
): Promise<T> => {
  try {
    const response = await requestFn();
    if (response?.data) {
      return response.data;
    }
    return response;
  } catch (error: any) {
    const status = error.response?.status as number | undefined;
    const data = error.response?.data;

    if (data && typeof data === 'object') {
      const message =
        (typeof data.message === 'string' && data.message) || getApiErrorMessage(error);
      throw {
        ...data,
        success: false,
        message,
        status,
      };
    }

    throw {
      success: false,
      message: getApiErrorMessage(error),
      status,
    };
  }
};

// 1. POST /api/v1/discharge/initiate
export const initiateDischargeApi = (
  payload: InitiateDischargePayload
): Promise<ApiResponse<ActiveDischarge>> =>
  handleApiResponse(() => dischargeApi.post('/discharge/initiate', payload));

// 2. GET /api/v1/discharge/active
export const getActiveDischargesApi = (): Promise<ActiveDischargesApiResponse> =>
  handleApiResponse(() => dischargeApi.get('/discharge/active'));

// 3. GET /api/v1/discharge/final-bills
export const getFinalBillsApi = (
  params: FinalBillsParams
): Promise<ApiResponse<FinalBillsApiData>> =>
  handleApiResponse(() =>
    dischargeApi.get('/discharge/final-bills', { params })
  );

// 4. GET /api/v1/discharge/{discharge_id}
export const getDischargeByIdApi = (
  dischargeId: number
): Promise<ApiResponse<ActiveDischarge>> =>
  handleApiResponse(() => dischargeApi.get(`/discharge/${dischargeId}`));

// 5. GET /api/v1/discharge/by-appointment/{appointment_id}
export const getDischargeByAppointmentIdApi = (
  appointmentId: number | string
): Promise<ApiResponse<ActiveDischarge>> =>
  handleApiResponse(() =>
    dischargeApi.get(`/discharge/by-appointment/${appointmentId}`)
  );

// 6. GET /api/v1/discharge/{discharge_id}/clearance-status
export const getClearanceStatusApi = (
  dischargeId: number
): Promise<ApiResponse<ClearanceStatus>> =>
  handleApiResponse(() =>
    dischargeApi.get(`/discharge/${dischargeId}/clearance-status`)
  );

// 7. PATCH /api/v1/discharge/{discharge_id}/clear-pharmacy
export const clearPharmacyApi = (
  dischargeId: number,
  payload: ClearPharmacyPayload
): Promise<ApiResponse<any>> =>
  handleApiResponse(() =>
    dischargeApi.patch(`/discharge/${dischargeId}/clear-pharmacy`, payload)
  );

// 8. GET /api/v1/discharge/{discharge_id}/final-bill
export const getFinalBillApi = (
  dischargeId: number
): Promise<ApiResponse<FinalBill>> =>
  handleApiResponse(() =>
    dischargeApi.get(`/discharge/${dischargeId}/final-bill`)
  );

// 9. POST /api/v1/discharge/{discharge_id}/generate-final-bill
export const generateFinalBillApi = (
  dischargeId: number,
  payload: GenerateFinalBillPayload
): Promise<ApiResponse<FinalBill>> =>
  handleApiResponse(() =>
    dischargeApi.post(`/discharge/${dischargeId}/generate-final-bill`, payload)
  );

// 10. PATCH /api/v1/discharge/{discharge_id}/clear-billing
export const clearBillingApi = (
  dischargeId: number,
  payload: ClearBillingPayload
): Promise<ApiResponse<any>> =>
  handleApiResponse(() =>
    dischargeApi.patch(`/discharge/${dischargeId}/clear-billing`, payload)
  );

// 11. PATCH /api/v1/discharge/{discharge_id}/clear-payment
export const clearPaymentApi = (
  dischargeId: number,
  payload: ClearPaymentPayload
): Promise<ApiResponse<any>> =>
  handleApiResponse(() =>
    dischargeApi.patch(`/discharge/${dischargeId}/clear-payment`, payload)
  );

// 12. POST /api/v1/discharge/{discharge_id}/approve
export const approveDischargeiApi = (
  dischargeId: number
): Promise<ApiResponse<any>> =>
  handleApiResponse(() =>
    dischargeApi.post(`/discharge/${dischargeId}/approve`, {})
  );

// 13. GET /api/v1/discharge/{discharge_id}/gate-pass
export const getGatePassApi = (
  dischargeId: number
): Promise<ApiResponse<GatePass>> =>
  handleApiResponse(() =>
    dischargeApi.get(`/discharge/${dischargeId}/gate-pass`)
  );

// 14. GET /api/v1/discharge/{discharge_id}/gate-pass/download
export const downloadGatePassApi = async (dischargeId: number): Promise<Blob> => {
  const token = getApiAccessToken();
  const response = await dischargeApi.get(`/discharge/${dischargeId}/gate-pass/download`, {
    responseType: 'blob',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const blob = response.data as Blob;
  const type = blob.type || '';
  if (type.includes('json')) {
    const text = await blob.text();
    try {
      const parsed = JSON.parse(text) as { message?: string };
      throw new Error(parsed.message || 'Failed to download gate pass');
    } catch {
      throw new Error('Failed to download gate pass');
    }
  }
  return blob;
};
