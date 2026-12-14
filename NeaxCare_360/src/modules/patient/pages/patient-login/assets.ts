export const PATIENT_LOGIN_SUPPORT = {
  phoneDisplay: '1-800-NEXA-CARE',
  phoneHref: 'tel:18006392273',
  emailDisplay: 'care@nexacare.com',
  emailHref: 'mailto:care@nexacare.com',
} as const;

export const LOGIN_DESIGN = {
  primary: '#0866E8',
  primaryHover: '#0756C4',
  primaryDark: '#0645A0',
  navy: '#102A56',
  background: '#F3F8FF',
  inputBorder: '#DCE6F5',
  text: '#102A56',
  textSecondary: '#334155',
  muted: '#526580',
  white: '#FFFFFF',
  error: '#DC2626',
  success: '#16A34A',
} as const;

export const OTP_LENGTH = 6;
export const OTP_RESEND_SECONDS = 30;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
