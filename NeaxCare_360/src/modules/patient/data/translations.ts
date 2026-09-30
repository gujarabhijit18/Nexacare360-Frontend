import type { PortalLanguage } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface TranslationStrings {
  welcomeTitle: string;
  welcomeSubtitle: string;
  phoneLabel: string;
  sendOtp: string;
  otpLabel: string;
  login: string;
  register: string;
  continueAsGuest: string;
  privacyPolicy: string;
  nav: {
    dashboard: string;
    appointments: string;
    records: string;
    labReports: string;
    prescriptions: string;
    billing: string;
    documents: string;
    dischargeSummary: string;
    healthSummary: string;
    notifications: string;
    profile: string;
    settings: string;
    logout: string;
  };
  common: {
    view: string;
    download: string;
    cancel: string;
    save: string;
    search: string;
    filter: string;
    noResults: string;
    loading: string;
    markAllRead: string;
    edit: string;
    print: string;
    reschedule: string;
    bookAppointment: string;
  };
}

export const translations: Record<PortalLanguage, TranslationStrings> = {
  en: {
    welcomeTitle: 'Welcome to NexaCare Patient Portal',
    welcomeSubtitle: 'Access your health records, appointments, and more — securely.',
    phoneLabel: 'Mobile Number',
    sendOtp: 'Send OTP',
    otpLabel: 'Enter OTP',
    login: 'Login',
    register: 'Create Account',
    continueAsGuest: 'Continue as Guest',
    privacyPolicy: 'Privacy Policy',
    nav: {
      dashboard: 'Dashboard',
      appointments: 'My Appointments',
      records: 'Medical Records',
      labReports: 'Lab Reports',
      prescriptions: 'Prescriptions',
      billing: 'Billing & Payments',
      documents: 'Documents',
      dischargeSummary: 'Discharge Summary',
      healthSummary: 'Health Summary',
      notifications: 'Notifications',
      profile: 'Profile',
      settings: 'Settings',
      logout: 'Logout',
    },
    common: {
      view: 'View',
      download: 'Download',
      cancel: 'Cancel',
      save: 'Save',
      search: 'Search',
      filter: 'Filter',
      noResults: 'No results found',
      loading: 'Loading...',
      markAllRead: 'Mark all as read',
      edit: 'Edit',
      print: 'Print',
      reschedule: 'Reschedule',
      bookAppointment: 'Book Appointment',
    },
  },
  hi: {
    welcomeTitle: 'नेक्साकेयर रोगी पोर्टल में आपका स्वागत है',
    welcomeSubtitle: 'अपने स्वास्थ्य रिकॉर्ड, अपॉइंटमेंट और अधिक — सुरक्षित रूप से एक्सेस करें।',
    phoneLabel: 'मोबाइल नंबर',
    sendOtp: 'OTP भेजें',
    otpLabel: 'OTP दर्ज करें',
    login: 'लॉगिन',
    register: 'खाता बनाएं',
    continueAsGuest: 'अतिथि के रूप में जारी रखें',
    privacyPolicy: 'गोपनीयता नीति',
    nav: {
      dashboard: 'डैशबोर्ड',
      appointments: 'मेरे अपॉइंटमेंट',
      records: 'चिकित्सा रिकॉर्ड',
      labReports: 'लैब रिपोर्ट',
      prescriptions: 'नुस्खे',
      billing: 'बिलिंग और भुगतान',
      documents: 'दस्तावेज़',
      dischargeSummary: 'डिस्चार्ज सारांश',
      healthSummary: 'स्वास्थ्य सारांश',
      notifications: 'सूचनाएं',
      profile: 'प्रोफ़ाइल',
      settings: 'सेटिंग्स',
      logout: 'लॉगआउट',
    },
    common: {
      view: 'देखें',
      download: 'डाउनलोड',
      cancel: 'रद्द करें',
      save: 'सहेजें',
      search: 'खोजें',
      filter: 'फ़िल्टर',
      noResults: 'कोई परिणाम नहीं मिला',
      loading: 'लोड हो रहा है...',
      markAllRead: 'सभी पढ़ा हुआ चिह्नित करें',
      edit: 'संपादित करें',
      print: 'प्रिंट',
      reschedule: 'पुनर्निर्धारित',
      bookAppointment: 'अपॉइंटमेंट बुक करें',
    },
  },
  mr: {
    welcomeTitle: 'नेक्साकेअर रुग्ण पोर्टलमध्ये आपले स्वागत आहे',
    welcomeSubtitle: 'आपले आरोग्य रेकॉर्ड, अपॉइंटमेंट आणि अधिक — सुरक्षितपणे ऍक्सेस करा.',
    phoneLabel: 'मोबाइल नंबर',
    sendOtp: 'OTP पाठवा',
    otpLabel: 'OTP प्रविष्ट करा',
    login: 'लॉगिन',
    register: 'खाते तयार करा',
    continueAsGuest: 'अतिथी म्हणून सुरू ठेवा',
    privacyPolicy: 'गोपनीयता धोरण',
    nav: {
      dashboard: 'डॅशबोर्ड',
      appointments: 'माझे अपॉइंटमेंट',
      records: 'वैद्यकीय रेकॉर्ड',
      labReports: 'लॅब अहवाल',
      prescriptions: 'प्रिस्क्रिप्शन',
      billing: 'बिलिंग आणि पेमेंट',
      documents: 'कागदपत्रे',
      dischargeSummary: 'डिस्चार्ज सारांश',
      healthSummary: 'आरोग्य सारांश',
      notifications: 'सूचना',
      profile: 'प्रोफाइल',
      settings: 'सेटिंग्ज',
      logout: 'लॉगआउट',
    },
    common: {
      view: 'पहा',
      download: 'डाउनलोड',
      cancel: 'रद्द करा',
      save: 'जतन करा',
      search: 'शोधा',
      filter: 'फिल्टर',
      noResults: 'कोणतेही परिणाम सापडले नाहीत',
      loading: 'लोड होत आहे...',
      markAllRead: 'सर्व वाचले म्हणून चिन्हांकित करा',
      edit: 'संपादित करा',
      print: 'प्रिंट',
      reschedule: 'पुन्हा वेळ ठरवा',
      bookAppointment: 'अपॉइंटमेंट बुक करा',
    },
  },
};
