export declare const loginApi: (payload: Record<string, unknown>) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    role?: string;
    user?: { role?: string };
  };
}>;

export declare const sendOtpApi: (payload: { email: string }) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const verifyOtpApi: (payload: {
  email: string;
  otp: string;
}) => Promise<{ success?: boolean; message?: string }>;

export declare const activateAccountApi: (payload: {
  email: string;
  otp: string;
}) => Promise<{ success?: boolean; message?: string }>;

export declare const getMeApi: (token: string) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id: number | string;
    email: string;
    full_name: string;
    role_name: string;
    profile_image?: string | null;
  };
}>;

export declare const forgotPasswordApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

export declare const resetPasswordApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

export declare const changePasswordApi: (
  payload: Record<string, unknown>,
  token: string
) => Promise<unknown>;

export declare const refreshTokenApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

declare const api: unknown;
export default api;
