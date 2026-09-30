export interface UserProfile {
  id: number;
  user_code: string;
  full_name: string;
  email: string;
  phone: string;
  role_id: number;
  role_name: string;
  profile_image: string | null;
  gender: string | null;
  date_of_birth: string | null;
  address: string | null;
  is_active: boolean;
  is_verified: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
}

export interface GetMeResponse {
  success: boolean;
  message: string;
  data: UserProfile;
}

export interface UpdateProfileResponse {
  success: boolean;
  message: string;
  data: UserProfile;
}
