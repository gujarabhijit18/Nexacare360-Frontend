export type AuthSource = 'backend' | 'demo';

export type OfflineLoginMethod = 'email-password' | 'email-otp' | 'phone-otp';

export interface VerifiedAuthProfile {
  id: string;
  email: string;
  full_name: string;
  role_name: string;
  profile_image?: string | null;
  user_code?: string;
  nurse_id?: number | string;
  hospital_id?: string;
  phone?: string;
}

export interface CipherBundle {
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface PasswordVerifier {
  salt: string;
  hash: string;
  iterations: number;
}

export interface VerifiedOfflineSessionRecord {
  email: string;
  phone: string;
  userId: string;
  hospitalId: string;
  profile: VerifiedAuthProfile;
  tokenCipher?: CipherBundle;
  deviceTokenCipher: CipherBundle;
  passwordVerifier?: PasswordVerifier;
  verifiedAt: number;
  expiresAt: number;
  source: 'backend';
  lastLoginMethod?: OfflineLoginMethod;
}

export interface UnlockedOfflineSession {
  profile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}
