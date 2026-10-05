import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const PATIENT_LOGIN_SUPPORT = {
  phoneDisplay: '1-800-NEXA-CARE',
  phoneHref: 'tel:18006392273',
  emailDisplay: 'care@nexacare.com',
  emailHref: 'mailto:care@nexacare.com',
} as const;

export const LOGIN_DESIGN = {
  primary: '#0F6FD6',
  primaryHover: '#1677E8',
  primaryDark: '#0B5BB5',
  inputBorder: '#D1D5DB',
  text: '#111827',
  textSecondary: '#374151',
  muted: '#6B7280',
  pageBg: '#F8FAFC',
  white: '#FFFFFF',
  error: '#DC2626',
  success: '#16A34A',
  cardMobile: 'rgba(255,255,255,0.98)',
} as const;

export const OTP_LENGTH = 6;
export const OTP_RESEND_SECONDS = 30;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
