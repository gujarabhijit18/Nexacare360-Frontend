export type AuthSource = 'backend' | 'demo';

export interface VerifiedAuthProfile {
  id: string;
  email: string;
  full_name: string;
  role_name: string;
  profile_image?: string | null;
  user_code?: string;
  nurse_id?: number | string;
  hospital_id?: string;
}

export interface VerifiedOfflineSessionRecord {
  email: string;
  phone?: string;
  userId: string;
  hospitalId: string;
  profile: VerifiedAuthProfile;
  tokenCipher: {
    salt: string;
    iv: string;
    ciphertext: string;
  };
  deviceTokenCipher?: {
    salt: string;
    iv: string;
    ciphertext: string;
  };
  passwordVerifier?: {
    salt: string;
    hash: string;
    iterations: number;
  };
  verifiedAt: number;
  expiresAt: number;
  source: 'backend';
}

export interface UnlockedOfflineSession {
  profile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}
