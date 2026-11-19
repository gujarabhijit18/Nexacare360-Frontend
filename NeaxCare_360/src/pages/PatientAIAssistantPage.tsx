import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Phone,
  MessageSquare,
  MessageCircle,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Calendar,
  Activity,
  Heart,
  Clock,
  Send,
  Volume2,
  Mic,
  ArrowRight,
  ShieldAlert,
  Search,
  Check,
  RefreshCw,
  User,
  Plus,
  ChevronRight,
  ChevronDown,
  Languages,
  Bell,
  Stethoscope,
  Smile,
  X,
  PhoneCall,
  UserCheck,
  MapPin,
  Mail,
  Map,
  Navigation,
  Compass,
  LogIn,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PatientDoctor } from '@/data/patientDoctors';
import { SymptomMapping } from '@/data/patientSymptoms';
import { initialAppointments, PatientAppointment } from '@/data/patientAppointments';
import { initialReminderLogs, ReminderLog } from '@/data/patientReminders';
import type { ChatMessage } from '@/data/patientMessages';
import {
  getLocalizedBotResponse,
  getPatientAIAssistantTranslations,
  getVoiceStatusLabel,
  type PortalLang,
} from '@/locales/patient-ai-assistant';
import { useApp } from '../context/AppContext';
import { listPublicDoctorsApi, listDepartmentsApi } from '../api/api';
import type { Department } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { PageHeader } from '@/components/layout/PageHeader';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const PORTAL_LANG_KEY = 'nexacare_patient_portal_lang';
const PORTAL_FONT_FAMILY = "'Inter', 'Noto Sans Devanagari', system-ui, sans-serif";
const PORTAL_FONT_LINK_ID = 'patient-portal-google-fonts';

const LANGUAGE_OPTIONS: { value: PortalLang; label: string; sublabel: string }[] = [
  { value: 'en', label: 'English', sublabel: 'English' },
  { value: 'hi', label: 'हिंदी', sublabel: 'Hindi' },
  { value: 'mr', label: 'मराठी', sublabel: 'Marathi' },
];

const LOCAL_ADDRESS_TEXTS = {
  en: {
    sectionTitle: "Hospital Location & Contact",
    sectionSubtitle: "Visit us or get in touch for round-the-clock medical care",
    hospitalName: "NexaCare 360 Multi-Specialty Hospital",
    badgeHQ: "HQ & Trauma Center",
    addressLabel: "Address",
    addressValue: "NexaCare 360 Healthcare Tower, Plot No. 45, Sector 12, Pune",
    phoneLabel: "General Queries",
    phoneValue: "+91 11 4567 8900",
    emergencyLabel: "Emergency Helpline (24/7)",
    emergencyValue: "1800-NEXA-911 (Toll Free)",
    emailLabel: "Email Support",
    emailValue: "care@nexacare360.com",
    hoursLabel: "Operational Hours",
    hoursValue: "Emergency & Trauma: 24/7 Open",
    opdHoursValue: "Outpatient Department (OPD): 9:00 AM - 8:00 PM (Mon-Sat)",
    btnDirections: "Get Directions",
    btnCallNow: "Call Desk",
    tabMainCampus: "Main Campus Map",
    tabEmergency: "Emergency Gate Map",
    tabPharmacy: "Nearest Pharmacy",
    mapInteractionHint: "Use gestures to pinch/zoom and pan the live map"
  },
  hi: {
    sectionTitle: "अस्पताल का स्थान और संपर्क",
    sectionSubtitle: "चौबीसों घंटे चिकित्सा देखभाल के लिए हमसे मिलें या संपर्क करें",
    hospitalName: "नेक्साकेयर 360 मल्टी-स्पेशलिटी अस्पताल",
    badgeHQ: "मुख्यालय और ट्रॉमा सेंटर",
    addressLabel: "पता",
    addressValue: "नेक्साकेयर 360 हेल्थकेयर टावर, प्लॉट नंबर 45, सेक्टर 12, द्वारका,पुणे",
    phoneLabel: "सामान्य पूछताछ",
    phoneValue: "+91 11 4567 8900",
    emergencyLabel: "आपातकालीन हेल्पलाइन (24/7)",
    emergencyValue: "1800-NEXA-911 (टोल फ्री)",
    emailLabel: "ईमेल समर्थन",
    emailValue: "care@nexacare360.com",
    hoursLabel: "कार्यकारी घंटे",
    hoursValue: "आपातकालीन और आघात: 24/7 खुला",
    opdHoursValue: "बाह्य रोगी विभाग (OPD): सुबह 9:00 - रात 8:00 (सोम-शनि)",
    btnDirections: "दिशा-निर्देश",
    btnCallNow: "कॉल करें",
    tabMainCampus: "मुख्य परिसर",
    tabEmergency: "आपातकालीन द्वार",
    tabPharmacy: "निकटतम फार्मेसी",
    mapInteractionHint: "लाइव मानचित्र को ज़ूम और स्थानांतरित करने के लिए जेस्चर का उपयोग करें"
  },
  mr: {
    sectionTitle: "रुग्णालय स्थान आणि संपर्क",
    sectionSubtitle: "२४ तास वैद्यकीय काळजीसाठी आम्हाला भेट द्या किंवा संपर्क साधा",
    hospitalName: "नेक्साकेअर 360 मल्टी-स्पेशालिटी रुग्णालय",
    badgeHQ: "मुख्यालय आणि ट्रॉमा सेंटर",
    addressLabel: "पत्ता",
    addressValue: "नेक्साकेअर 360 हेल्थकेअर टॉवर, प्लॉट नंबर 45, सेक्टर 12, द्वारका, पुणे",
    phoneLabel: "सामान्य चौकशी",
    phoneValue: "+91 11 4567 8900",
    emergencyLabel: "आणीबाणी हेल्पलाइन (24/7)",
    emergencyValue: "1800-NEXA-911 (टोल फ्री)",
    emailLabel: "ईमेल समर्थन",
    emailValue: "care@nexacare360.com",
    hoursLabel: "कामाची वेळ",
    hoursValue: "आणीबाणी आणि अपघात विभाग: 24/7 उघडे",
    opdHoursValue: "बाह्यरुग्ण विभाग (OPD): सकाळी 9:00 - रात्री 8:00 (सोम-शनि)",
    btnDirections: "दिशा-निर्देश",
    btnCallNow: "कॉल करा",
    tabMainCampus: "मुख्य परिसर नकाशा",
    tabEmergency: "आणीबाणी गेट",
    tabPharmacy: "जवळची फार्मसी",
    mapInteractionHint: "लाइव नकाशा झूम आणि हलवण्यासाठी जेश्चर वापरा"
  }
};

function readStoredLang(): PortalLang {
  const saved = localStorage.getItem(PORTAL_LANG_KEY);
  return saved === 'hi' || saved === 'mr' ? saved : 'en';
}

const SYMPTOM_TYPE_TO_DEPARTMENT: Record<string, string> = {
  cardiology: 'Cardiology',
  general: 'General Medicine',
  neurology: 'Neurology',
  orthopedics: 'Orthopedics',
  dermatology: 'Dermatology',
  pediatrics: 'Pediatrics',
  ent: 'ENT',
  ophthalmology: 'Ophthalmology',
  gastroenterology: 'Gastroenterology',
  urology: 'Urology',
  nephrology: 'Nephrology',
  pulmonology: 'Pulmonology',
  gynecology: 'Gynecology',
  psychiatry: 'Psychiatry',
  endocrinology: 'Endocrinology',
  oncology: 'Oncology',
  dentistry: 'Dentistry',
  emergency: 'Emergency Medicine'
};

type SymptomRule = {
  department: string;
  specialty: string;
  urgency: 'Low' | 'Medium' | 'High' | 'Critical';
  keywords: string[];
  severityWeight: number;
};

const SYMPTOM_RULES: SymptomRule[] = [
  { department: 'Emergency Medicine', specialty: 'Emergency Specialist', urgency: 'Critical', severityWeight: 200, keywords: ['severe chest pain', 'unconsciousness', 'major accident', 'heavy bleeding', 'severe breathing difficulty', 'stroke symptoms'] },
  { department: 'Cardiology', specialty: 'Cardiologist', urgency: 'High', severityWeight: 140, keywords: ['chest pain', 'heart pain', 'palpitations', 'high bp', 'low bp', 'heart attack symptoms', 'irregular heartbeat', 'shortness of breath', 'hypertension', 'cardio', 'cardiologist', 'cardiology', 'chest tightness', 'chest pressure', 'heart attack'] },
  { department: 'Neurology', specialty: 'Neurologist', urgency: 'High', severityWeight: 130, keywords: ['headache', 'migraine', 'dizziness', 'vertigo', 'seizures', 'fits', 'numbness', 'memory loss', 'tremors', 'neuro', 'neurology', 'neurologist', 'headaches', 'migraines'] },
  { department: 'Orthopedics', specialty: 'Orthopedic Specialist', urgency: 'Medium', severityWeight: 95, keywords: ['knee pain', 'joint pain', 'back pain', 'neck pain', 'shoulder pain', 'bone fracture', 'arthritis', 'hip pain', 'muscle injury', 'leg pain', 'ortho', 'orthopedic', 'orthopedics', 'orthopaedic', 'joint stiffness'] },
  { department: 'Dermatology', specialty: 'Dermatologist', urgency: 'Low', severityWeight: 75, keywords: ['skin rash', 'acne', 'pimples', 'itching', 'allergy', 'skin infection', 'eczema', 'psoriasis', 'pigmentation', 'hair loss', 'derma', 'dermatology', 'dermatologist', 'skin rashes', 'rash'] },
  { department: 'ENT', specialty: 'ENT Specialist', urgency: 'Medium', severityWeight: 80, keywords: ['ear pain', 'hearing loss', 'nose bleeding', 'sinus infection', 'sore throat', 'tonsillitis', 'ear infection', 'voice problem', 'ent', 'earache', 'nose bleed'] },
  { department: 'Ophthalmology', specialty: 'Eye Specialist', urgency: 'Medium', severityWeight: 85, keywords: ['eye pain', 'blurred vision', 'eye redness', 'eye infection', 'cataract', 'vision problem', 'dry eyes', 'ophthalmologist', 'ophthalmology', 'blurry vision', 'eye irritation'] },
  { department: 'Gastroenterology', specialty: 'Gastroenterologist', urgency: 'Medium', severityWeight: 90, keywords: ['stomach pain', 'acidity', 'gastric problem', 'constipation', 'diarrhea', 'vomiting', 'nausea', 'indigestion', 'liver problem', 'abdominal pain', 'stomach ache'] },
  { department: 'Urology', specialty: 'Urologist', urgency: 'Medium', severityWeight: 120, keywords: ['kidney stone', 'pain while urinating', 'blood in urine', 'urinary infection', 'frequent urination', 'burning urination', 'bladder pain', 'urinary retention', 'kidney pain', 'urology', 'urologist', 'kidney stones', 'burning urine', 'urine burn', 'painful urination'] },
  { department: 'Nephrology', specialty: 'Nephrologist', urgency: 'High', severityWeight: 125, keywords: ['kidney disease', 'kidney failure', 'swelling due to kidney disease', 'protein in urine', 'chronic kidney problems', 'nephrology', 'nephrologist'] },
  { department: 'Pulmonology', specialty: 'Pulmonologist', urgency: 'High', severityWeight: 115, keywords: ['asthma', 'breathing difficulty', 'copd', 'persistent cough', 'lung infection', 'wheezing', 'chest congestion', 'pulmonologist', 'pulmonology'] },
  { department: 'Gynecology', specialty: 'Gynecologist', urgency: 'Medium', severityWeight: 90, keywords: ['pregnancy', 'menstrual pain', 'irregular periods', 'pcos', 'vaginal infection', 'female infertility', 'pelvic pain', 'gynecologist', 'gynecology', 'pregnant', 'period pain'] },
  { department: 'Pediatrics', specialty: 'Pediatric Specialist', urgency: 'Medium', severityWeight: 100, keywords: ['child fever', 'child cough', 'child vaccination', 'child growth issues', 'newborn care', 'pediatric infections', 'pediatrics', 'pediatrician', 'baby fever', 'baby cough'] },
  { department: 'Psychiatry', specialty: 'Psychiatrist', urgency: 'Medium', severityWeight: 85, keywords: ['anxiety', 'depression', 'stress', 'panic attack', 'insomnia', 'mental health issues', 'psychiatry', 'psychiatrist'] },
  { department: 'Endocrinology', specialty: 'Endocrinologist', urgency: 'Medium', severityWeight: 95, keywords: ['diabetes', 'thyroid', 'hormonal imbalance', 'obesity', 'high blood sugar', 'low blood sugar', 'endocrinology', 'endocrinologist'] },
  { department: 'Oncology', specialty: 'Oncologist', urgency: 'High', severityWeight: 130, keywords: ['cancer', 'tumor', 'abnormal lump', 'chemotherapy consultation', 'oncologist', 'oncology'] },
  { department: 'Dentistry', specialty: 'Dentist', urgency: 'Medium', severityWeight: 80, keywords: ['tooth pain', 'gum bleeding', 'cavities', 'tooth infection', 'root canal', 'wisdom tooth pain', 'dentist', 'dentistry', 'dental', 'toothache'] },
  { department: 'General Medicine', specialty: 'General Practitioner', urgency: 'Medium', severityWeight: 70, keywords: ['fever', 'cold', 'cough', 'viral fever', 'body pain', 'weakness', 'fatigue', 'chills', 'infection', 'high temperature', 'general illness', 'general practitioner', 'general medicine', 'general physician', 'flu', 'head cold', 'body ache', 'coughs', 'fevers'] }
];

function normalizeSymptomText(input: string): string {
  return input.toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenizeSymptomText(input: string): string[] {
  const normalized = normalizeSymptomText(input);
  const parts = normalized
    .split(/[,;/\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return Array.from(new Set(parts));
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWordOrPhraseMatch(input: string, keyword: string): boolean {
  const escaped = escapeRegExp(keyword);
  const regex = new RegExp(`(?:^|\\W)${escaped}(?:$|\\W)`, 'i');
  return regex.test(input);
}

function normalizeDeptName(name: string): string {
  return name.toLowerCase().trim();
}

function isSpecialtyRelevantToDepartment(specialtyStr: string, departmentStr: string): boolean {
  if (!specialtyStr || !departmentStr) return true;
  const spec = specialtyStr.toLowerCase().trim();
  const dept = departmentStr.toLowerCase().trim();

  // If specialty contains department, or department contains specialty, it's relevant
  if (spec.includes(dept) || dept.includes(spec)) return true;

  // Check common mappings
  if (dept.includes('cardio')) return spec.includes('cardio');
  if (dept.includes('neuro')) return spec.includes('neuro');
  if (dept.includes('ortho')) return spec.includes('ortho');
  if (dept.includes('derm')) return spec.includes('derm') || spec.includes('skin');
  if (dept.includes('pedia')) return spec.includes('pedia') || spec.includes('child');
  if (dept.includes('gastro')) return spec.includes('gastro');
  if (dept.includes('ent')) return spec.includes('ent') || spec.includes('ear') || spec.includes('throat');
  if (dept.includes('ophthalm')) return spec.includes('eye') || spec.includes('ophthalm');
  if (dept.includes('urolog')) return spec.includes('urolog');
  if (dept.includes('nephrolog')) return spec.includes('nephrolog') || spec.includes('kidney');
  if (dept.includes('pulmonolog')) return spec.includes('pulmonolog') || spec.includes('lung') || spec.includes('chest');
  if (dept.includes('gynecolog')) return spec.includes('gynecolog') || spec.includes('obstet');
  if (dept.includes('psychiatr')) return spec.includes('psychiatr') || spec.includes('mental');
  if (dept.includes('endocrinolog')) return spec.includes('endocrinolog') || spec.includes('diabet') || spec.includes('thyroid');
  if (dept.includes('oncolog')) return spec.includes('oncolog') || spec.includes('cancer');
  if (dept.includes('dentist') || dept.includes('dental')) return spec.includes('dent') || spec.includes('dental') || spec.includes('orthodont');
  if (dept.includes('general') || dept.includes('medicine')) return spec.includes('general') || spec.includes('physician') || spec.includes('practitioner') || spec.includes('medicine');
  if (dept.includes('patho')) return spec.includes('patho');

  // Check if specialty belongs to another major department
  const otherDepts = ['cardio', 'neuro', 'ortho', 'derm', 'pedia', 'gastro', 'ent', 'ophthalm', 'urolog', 'nephrolog', 'pulmonolog', 'gynecolog', 'psychiatr', 'endocrinolog', 'oncolog', 'dentist', 'dental', 'general', 'patho'];
  const matchedOther = otherDepts.find(d => spec.includes(d));
  if (matchedOther) {
    const deptMatchesOther = otherDepts.find(d => dept.includes(d));
    return deptMatchesOther === matchedOther;
  }

  return true;
}

function resolveDepartmentId(departments: Department[], departmentName: string): number | null {
  const target = normalizeDeptName(departmentName);
  if (!target || !departments.length) return null;
  const match = departments.find((d) => normalizeDeptName(d.department_name) === target);
  return match?.department_id ?? null;
}

function resolveDepartmentLabel(departments: Department[], departmentId: number): string {
  const match = departments.find((d) => d.department_id === departmentId);
  return match?.department_name ?? '';
}

function getDefaultBookingDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().split('T')[0];
}

function isDoctorActiveAndAvailable(d: PatientDoctor): boolean {
  const dyn = d as unknown as { is_active?: boolean; active?: boolean; isActive?: boolean };
  const isActive = dyn.is_active !== false && dyn.active !== false && dyn.isActive !== false;
  const hasSlots = Array.isArray(d.availability) && d.availability.length > 0;
  return isActive && hasSlots;
}

function getDoctorQualification(d: PatientDoctor): string {
  const dyn = d as unknown as { qualification?: string };
  return dyn.qualification || d.specialty || 'N/A';
}

function getDoctorConsultationFee(d: PatientDoctor): string {
  const dyn = d as unknown as { consultation_fee?: number | string; consultationFee?: number | string; fee?: number | string };
  const rawFee = dyn.consultation_fee ?? dyn.consultationFee ?? dyn.fee;
  if (rawFee === undefined || rawFee === null || rawFee === '') return 'N/A';
  return typeof rawFee === 'number' ? `INR ${rawFee}` : String(rawFee);
}

function matchRuleFromSymptoms(symptomsText: string): SymptomRule | null {
  const normalized = normalizeSymptomText(symptomsText);
  if (!normalized) return null;

  const scored = SYMPTOM_RULES.map((rule) => {
    let ruleScore = 0;
    let matchedKeywordsCount = 0;
    rule.keywords.forEach((keyword) => {
      const normalizedKeyword = normalizeSymptomText(keyword);
      if (hasWordOrPhraseMatch(normalized, normalizedKeyword)) {
        ruleScore += normalizedKeyword.length * 100;
        matchedKeywordsCount++;
      }
    });
    return {
      rule,
      score: matchedKeywordsCount > 0 ? ruleScore + rule.severityWeight : 0
    };
  }).filter((entry) => entry.score > 0);

  if (!scored.length) {
    return null;
  }
  scored.sort((a, b) => b.score - a.score);
  return scored[0].rule;
}

function toSymptomMapping(
  rule: SymptomRule | null,
  symptomsText: string,
  doctorsList: PatientDoctor[] = []
): SymptomMapping | null {
  if (!rule) return null;
  const suggestionDoctor = doctorsList.find((d) => isDoctorActiveAndAvailable(d)) ?? doctorsList[0];
  return {
    keywords: rule.keywords,
    department: rule.department,
    specialty: rule.specialty,
    urgency: rule.urgency,
    confidenceScore: 90,
    explanation: `Symptoms mapped to ${rule.department}.`,
    suggestedDoctorId: suggestionDoctor?.id || '',
    alternativeDoctorId: suggestionDoctor?.id || '',
    slots: suggestionDoctor?.availability || [],
    insights: [`Primary symptom cluster indicates ${rule.department}.`, `Only doctors from ${rule.department} are recommended.`]
  };
}

function getSymptomDepartmentResolution(symptomKey: string): { mapping: SymptomMapping | null; departmentName: string | null } {
  const department = SYMPTOM_TYPE_TO_DEPARTMENT[symptomKey];
  if (!department) {
    return { mapping: null, departmentName: null };
  }
  const rule = SYMPTOM_RULES.find((r) => normalizeSymptomText(r.department) === normalizeSymptomText(department));
  if (!rule) {
    return { mapping: null, departmentName: null };
  }
  return {
    mapping: toSymptomMapping(rule, symptomKey),
    departmentName: rule.department,
  };
}

function getManualSymptomDepartmentResolution(symptomsText: string): { mapping: SymptomMapping | null; departmentName: string | null } {
  const matchedRule = matchRuleFromSymptoms(symptomsText);
  if (!matchedRule) {
    return { mapping: null, departmentName: null };
  }
  return {
    mapping: toSymptomMapping(matchedRule, symptomsText),
    departmentName: matchedRule.department,
  };
}

function getNextWeekdays(count = 7): string[] {
  const dates: string[] = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + 1);
  while (dates.length < count) {
    if (cursor.getDay() !== 0) {
      dates.push(cursor.toISOString().split('T')[0]);
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

/** Returns the short day name (Mon,Tue,...,Sat,Sun) for an ISO date string */
function getDayName(isoDate: string): string {
  return new Date(isoDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
}

/** Normalizes a time string to HH:MM format for reliable comparisons */
function normalizeTime(timeStr: string): string {
  if (!timeStr) return '';
  const match = timeStr.trim().match(/^(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?$/i);
  if (!match) return timeStr.trim().toLowerCase();
  let [_, hoursStr, minutesStr, secondsStr, modifier] = match;
  let hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);
  if (modifier && modifier.toUpperCase() === 'PM' && hours < 12) {
    hours += 12;
  }
  if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) {
    hours = 0;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function getFallbackAvailableDays(department?: string, specialty?: string, name?: string): string[] {
  const dept = (department || '').toLowerCase();
  const spec = (specialty || '').toLowerCase();
  const nm = (name || '').toLowerCase();

  // Explicit check for known API doctors by name
  if (nm.includes('nikhil') || nm.includes('patwardhan')) {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  }
  if (nm.includes('radhika') && nm.includes('patil')) {
    return ['Mon', 'Wed', 'Fri'];
  }
  if (nm.includes('radhika') && nm.includes('sawala')) {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }

  // Fallback by department or specialty
  if (dept.includes('cardio') || spec.includes('cardio')) {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }
  if (dept.includes('neuro') || spec.includes('neuro')) {
    return ['Mon', 'Wed', 'Fri'];
  }
  if (dept.includes('ortho') || spec.includes('ortho')) {
    return ['Tue', 'Thu', 'Sat'];
  }
  if (dept.includes('pedia') || spec.includes('pedia')) {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  }
  if (dept.includes('derm') || spec.includes('derm')) {
    return ['Mon', 'Wed', 'Thu', 'Fri'];
  }
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
}

/** Returns upcoming dates (next 14 days) that match the doctor's available days */
function getAvailableDatesForDoctor(availableDays?: string[]): string[] {
  if (!availableDays || availableDays.length === 0) return getNextWeekdays(7);
  const results: string[] = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + 1);
  let tries = 0;
  while (results.length < 7 && tries < 60) {
    const dayName = cursor.toLocaleDateString('en-US', { weekday: 'short' });
    if (availableDays.includes(dayName)) {
      results.push(cursor.toISOString().split('T')[0]);
    }
    cursor.setDate(cursor.getDate() + 1);
    tries++;
  }
  return results;
}

function validatePatientDetails(name: string, mobile: string): boolean {
  return Boolean(name.trim()) && mobile.length === 10 && /^[6-9]\d{9}$/.test(mobile);
}

function formatBookingDate(isoDate: string, lang: PortalLang): string {
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
  return new Date(isoDate + 'T12:00:00').toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function LanguageDropdown({
  lang,
  onChange,
  variant = 'light',
}: {
  lang: PortalLang;
  onChange: (next: PortalLang) => void;
  variant?: 'light' | 'dark';
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = LANGUAGE_OPTIONS.find((o) => o.value === lang) ?? LANGUAGE_OPTIONS[0];
  const isLight = variant === 'light';

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', onPointerDown);
    }
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  return (
    <div ref={containerRef} className="relative" style={{ fontFamily: PORTAL_FONT_FAMILY }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select language"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left shadow-sm transition-all min-w-[9.5rem] ${isLight
          ? 'border-neutral-200 bg-white text-neutral-800 hover:border-indigo-300 hover:bg-indigo-50/40'
          : 'border-neutral-600 bg-neutral-900 text-neutral-100 hover:border-neutral-500'
          }`}
      >
        <Languages className={`h-4 w-4 shrink-0 ${isLight ? 'text-indigo-600' : 'text-indigo-300'}`} />
        <span className="flex-1 min-w-0">
          <span className={`block text-base font-semibold leading-tight truncate ${isLight ? 'text-neutral-900' : 'text-white'}`}>
            {selected.label}
          </span>
          <span className={`block text-sm leading-tight truncate ${isLight ? 'text-neutral-500' : 'text-neutral-400'}`}>
            {selected.sublabel}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''} ${isLight ? 'text-neutral-500' : 'text-neutral-400'
            }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Language options"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className={`absolute right-0 top-[calc(100%+6px)] z-[60] w-full overflow-hidden rounded-xl border shadow-lg ${isLight ? 'border-neutral-200 bg-white' : 'border-neutral-600 bg-neutral-900'
              }`}
          >
            {LANGUAGE_OPTIONS.map((option) => {
              const isActive = option.value === lang;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors ${isActive
                    ? isLight
                      ? 'bg-indigo-50 text-indigo-900'
                      : 'bg-indigo-500/20 text-white'
                    : isLight
                      ? 'text-neutral-800 hover:bg-neutral-50'
                      : 'text-neutral-200 hover:bg-neutral-800'
                    }`}
                >
                  <span className="min-w-0">
                    <span className="block text-base font-semibold leading-snug">{option.label}</span>
                    <span className={`block text-sm leading-snug ${isLight ? 'text-neutral-500' : 'text-neutral-400'}`}>
                      {option.sublabel}
                    </span>
                  </span>
                  {isActive && <Check className={`h-4 w-4 shrink-0 ${isLight ? 'text-indigo-600' : 'text-indigo-300'}`} />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PatientAIAssistantPage() {
  // --- STATE MANAGEMENT ---
  const { bookAppointment, appointments: centralAppointments, updateAppointmentStatus, rescheduleAppointment, patients, addPatient } = useApp();
  const { toast } = useToast();



  // Local list of patient appointments (so patient can book, cancel, reschedule)
  const [appointments, setAppointments] = useState<PatientAppointment[]>(() => {
    const localData = localStorage.getItem('nexacare_patient_appointments');
    if (localData) {
      try {
        return JSON.parse(localData);
      } catch (e) {
        // Fallback
      }
    }
    return initialAppointments;
  });

  // Local list of reminder logs
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>(() => {
    const localData = localStorage.getItem('nexacare_reminder_logs');
    if (localData) {
      try {
        return JSON.parse(localData);
      } catch (e) {
        // Fallback
      }
    }
    return initialReminderLogs;
  });

  useEffect(() => {
    localStorage.setItem('nexacare_patient_appointments', JSON.stringify(appointments));
  }, [appointments]);

  useEffect(() => {
    localStorage.setItem('nexacare_reminder_logs', JSON.stringify(reminderLogs));
  }, [reminderLogs]);

  // Symptom Checker State
  const [symptomsInput, setSymptomsInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientMobile, setPatientMobile] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientDob, setPatientDob] = useState('1995-01-01');
  const [patientEmail, setPatientEmail] = useState('');
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [selectedReminderChannel, setSelectedReminderChannel] = useState<'SMS' | 'WhatsApp' | 'Voice Call'>('WhatsApp');
  const [selectedReminderSchedule, setSelectedReminderSchedule] = useState('24 hours before');

  // Rescheduling modal/state
  const [reschedulingAppointment, setReschedulingAppointment] = useState<PatientAppointment | null>(null);

  useOverlayScrollLock(!!reschedulingAppointment);
  const [newRescheduleSlot, setNewRescheduleSlot] = useState('');
  const [newRescheduleDate, setNewRescheduleDate] = useState('');

  // Floating Chatbot State
  const [showChatbot, setShowChatbot] = useState(false);
  const [lang, setLang] = useState<PortalLang>(readStoredLang);
  const copy = getPatientAIAssistantTranslations(lang);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const initialCopy = getPatientAIAssistantTranslations(readStoredLang());
    return [
      {
        id: 'msg-1',
        sender: 'bot',
        text: initialCopy.chat.welcome,
        timestamp: initialCopy.chat.justNow,
        language: readStoredLang(),
      },
    ];
  });
  const [chatbotInput, setChatbotInput] = useState('');
  const [isChatbotTyping, setIsChatbotTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatbotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (chatbotRef.current && !chatbotRef.current.contains(event.target as Node)) {
        setShowChatbot(false);
      }
    }
    function handleTouchOutside(event: TouchEvent) {
      if (chatbotRef.current && !chatbotRef.current.contains(event.target as Node)) {
        setShowChatbot(false);
      }
    }
    if (showChatbot) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleTouchOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleTouchOutside);
    };
  }, [showChatbot]);

  // Simulated Voice Waveform state
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceCallStatus, setVoiceCallStatus] = useState<'Idle' | 'Dialing' | 'Connected' | 'Completed'>('Idle');
  const [voiceCallTimer, setVoiceCallTimer] = useState(0);
  const [voiceCallReminderId, setVoiceCallReminderId] = useState<string | null>(null);
  const [voiceCallLogs, setVoiceCallLogs] = useState<{ sender: 'bot' | 'user'; text: string; time: string }[]>([]);
  const [voiceCallInput, setVoiceCallInput] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(new Array(16).fill(6));

  // Simulated WhatsApp State
  const [activeWhatsAppReminder, setActiveWhatsAppReminder] = useState<ReminderLog | null>(null);
  const [whatsappReplies, setWhatsappReplies] = useState<{ [key: string]: string }>({});

  // Tab state for the reminder simulator widget
  const [reminderSimTab, setReminderSimTab] = useState<'whatsapp' | 'sms' | 'voice'>('whatsapp');

  // Fallback for broken avatar images
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Booking mode toggle: quick wizard vs advanced AI form
  const [bookingMode, setBookingMode] = useState<'quick' | 'advanced' | null>(null);

  // Simple Booking wizard state (isolated from advanced AI flow)
  const [simpleStep, setSimpleStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [simpleSymptomType, setSimpleSymptomType] = useState('');
  const [simpleSymptomManual, setSimpleSymptomManual] = useState('');
  const [simpleSelectedDoctorId, setSimpleSelectedDoctorId] = useState('');
  const [simpleSelectedDoctor, setSimpleSelectedDoctor] = useState<PatientDoctor | null>(null);
  const [simpleBookingDate, setSimpleBookingDate] = useState('');
  const [simpleSelectedSlot, setSimpleSelectedSlot] = useState('');
  const [simpleRelatedDoctors, setSimpleRelatedDoctors] = useState<PatientDoctor[]>([]);
  const [simpleMapping, setSimpleMapping] = useState<SymptomMapping | null>(null);
  const [isBooking, setIsBooking] = useState(false);

  const [apiDoctors, setApiDoctors] = useState<PatientDoctor[]>([]);
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedDepartmentLabel, setSelectedDepartmentLabel] = useState('');
  const [departmentSelectionMode, setDepartmentSelectionMode] = useState<'auto' | 'manual'>('auto');
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const activeDoctors = apiDoctors;
  const quickDoctorsSource = apiDoctors;

  const simpleWeekdayDates = getNextWeekdays(7);
  const simpleSymptomLabel = simpleSymptomManual.trim()
    ? simpleSymptomManual.trim()
    : copy.simpleBooking.symptomTypes.find((s) => s.key === simpleSymptomType)?.label ?? simpleSymptomType;

  // --- TIMERS & ANIME EFFECT ---
  // Voice call timer & waveform
  useEffect(() => {
    let timerInterval: any;
    let waveInterval: any;

    if (voiceCallStatus === 'Connected') {
      timerInterval = setInterval(() => {
        setVoiceCallTimer(prev => prev + 1);
      }, 1000);

      waveInterval = setInterval(() => {
        setWaveformBars(prev => prev.map(() => Math.floor(Math.random() * 45) + 6));
      }, 120);
    } else if (voiceCallStatus === 'Dialing') {
      waveInterval = setInterval(() => {
        setWaveformBars(prev => prev.map((_, idx) => Math.floor(Math.sin(Date.now() / 150 + idx) * 12) + 16));
      }, 80);
    } else {
      setWaveformBars(new Array(16).fill(6));
    }

    return () => {
      clearInterval(timerInterval);
      clearInterval(waveInterval);
    };
  }, [voiceCallStatus]);

  // Scroll chatbot to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isChatbotTyping]);

  // Pre-load default WhatsApp session
  useEffect(() => {
    const whatsappLog = reminderLogs.find(r => r.channel === 'WhatsApp');
    if (whatsappLog) {
      setActiveWhatsAppReminder(whatsappLog);
    }
  }, [reminderLogs]);

  useEffect(() => {
    if (!document.getElementById(PORTAL_FONT_LINK_ID)) {
      const link = document.createElement('link');
      link.id = PORTAL_FONT_LINK_ID;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(PORTAL_LANG_KEY, lang);
    document.documentElement.lang = lang === 'en' ? 'en' : lang;
    const localized = getPatientAIAssistantTranslations(lang);
    setChatMessages([
      {
        id: 'msg-1',
        sender: 'bot',
        text: localized.chat.welcome,
        timestamp: localized.chat.justNow,
        language: lang,
      },
    ]);
  }, [lang]);

  useEffect(() => {
    (async () => {
      try {
        const res = await listDepartmentsApi({ page: 1, size: 100 });
        const items = res?.data?.items ?? [];
        setApiDepartments(items);
      } catch {
        setApiDepartments([]);
      }
    })();
  }, []);

  const selectDepartmentById = (deptId: number, mode: 'auto' | 'manual' = 'manual') => {
    const dept = apiDepartments.find((d) => d.department_id === deptId);
    if (!dept) return;
    setDepartmentSelectionMode(mode);
    setSelectedDepartmentId(dept.department_id);
    setSelectedDepartmentLabel(dept.department_name);
    setSimpleSelectedDoctorId('');
    setSelectedDoctorId('');
    setSimpleSelectedSlot('');
    setSelectedSlot('');
  };

  // Load public doctors from API filtered by department_id and date
  useEffect(() => {
    if (!selectedDepartmentId) {
      setApiDoctors([]);
      setSimpleRelatedDoctors([]);
      return;
    }

    const fetchDoctors = async () => {
      setDoctorsLoading(true);
      try {
        const activeDate = bookingMode === 'quick'
          ? simpleBookingDate
          : (bookingDate || getDefaultBookingDate());
        const params: any = {
          department_id: selectedDepartmentId,
        };
        if (activeDate) {
          params.date = activeDate;
        }

        const res = await listPublicDoctorsApi(params);
        if (res?.success && Array.isArray(res.data)) {
          const convert24hTo12h = (timeStr: string): string => {
            const [hoursStr, minutesStr] = timeStr.split(':');
            let hours = parseInt(hoursStr, 10);
            const minutes = minutesStr ? parseInt(minutesStr, 10) : 0;
            const modifier = hours >= 12 ? 'PM' : 'AM';
            if (hours > 12) hours -= 12;
            if (hours === 0) hours = 12;
            const pad = (num: number) => String(num).padStart(2, '0');
            return `${pad(hours)}:${pad(minutes)} ${modifier}`;
          };

          const avatars = [
            'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=150&auto=format&fit=crop&q=60',
            'https://images.unsplash.com/photo-1594824813573-246434de83fb?w=150&auto=format&fit=crop&q=60',
            'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150&auto=format&fit=crop&q=60',
            'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&auto=format&fit=crop&q=60',
            'https://images.unsplash.com/photo-1651008011612-e79a404505ec?w=150&auto=format&fit=crop&q=60',
            'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=60'
          ];

          // day_of_week: 0=Sun,1=Mon,...,6=Sat  → short names
          const DOW_TO_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
          const API_DOW_TO_DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

          const dayNameMapping: Record<string, string> = {
            'MONDAY': 'Mon',
            'TUESDAY': 'Tue',
            'WEDNESDAY': 'Wed',
            'THURSDAY': 'Thu',
            'FRIDAY': 'Fri',
            'SATURDAY': 'Sat',
            'SUNDAY': 'Sun',
            'MON': 'Mon',
            'TUE': 'Tue',
            'WED': 'Wed',
            'THU': 'Thu',
            'FRI': 'Fri',
            'SAT': 'Sat',
            'SUN': 'Sun'
          };

          const activeDoctorsFromApi = res.data.filter((doc: any) => {
            const isActive = doc?.is_active !== false && doc?.active !== false && doc?.isActive !== false;
            const isDateSelected = bookingMode === 'quick' ? Boolean(simpleBookingDate) : Boolean(bookingDate || getDefaultBookingDate());
            const hasAvailability = isDateSelected
              ? (Array.isArray(doc?.availability_slots) ? doc.availability_slots.length > 0 : true)
              : true;
            const matchesDept = !selectedDepartmentId ||
              Number(doc?.department_id) === Number(selectedDepartmentId) ||
              (selectedDepartmentLabel && doc?.department && doc.department.toLowerCase().trim() === selectedDepartmentLabel.toLowerCase().trim());
            const isRelevant = !selectedDepartmentLabel || !doc?.specialty ||
              isSpecialtyRelevantToDepartment(doc.specialty, selectedDepartmentLabel);
            return isActive && hasAvailability && matchesDept && isRelevant;
          });

          const mapped: PatientDoctor[] = activeDoctorsFromApi.map((doc: any, index: number) => {
            const availability = Array.isArray(doc.availability_slots)
              ? Array.from(new Set<string>(doc.availability_slots.map(convert24hTo12h)))
              : [];

            // available_days can come as day numbers [1,3,5] or day names ['Monday','Wed']
            let availableDays: string[] | undefined;
            if (Array.isArray(doc.working_days) && doc.working_days.length > 0) {
              availableDays = doc.working_days
                .map((d: any) => typeof d === 'string' ? dayNameMapping[d.toUpperCase()] : '')
                .filter(Boolean);
            } else if (Array.isArray(doc.weekly_schedule) && doc.weekly_schedule.length > 0) {
              availableDays = doc.weekly_schedule.map((s: any) => {
                if (s.day_name) {
                  return dayNameMapping[s.day_name.toUpperCase()] ?? '';
                }
                if (typeof s.day_of_week === 'number') {
                  return API_DOW_TO_DAY[s.day_of_week] ?? '';
                }
                return '';
              }).filter(Boolean);
            } else if (Array.isArray(doc.available_days) && doc.available_days.length > 0) {
              availableDays = doc.available_days.map((d: any) => {
                if (typeof d === 'number') return DOW_TO_DAY[d] ?? '';
                if (typeof d === 'string') {
                  // convert full names to short
                  const full = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                  const idx = full.findIndex(f => d.toLowerCase().startsWith(f.toLowerCase().slice(0, 3)));
                  return idx >= 0 ? DOW_TO_DAY[idx] : d.slice(0, 3);
                }
                return '';
              }).filter((d: any): d is string => Boolean(d));
            } else if (Array.isArray(doc.schedule) && doc.schedule.length > 0) {
              availableDays = Array.from(new Set<string>(doc.schedule.map((s: any) => (DOW_TO_DAY[s.day_of_week] ?? '') as string).filter((d: string) => d.length > 0)));
            }

            if (!availableDays || availableDays.length === 0) {
              availableDays = getFallbackAvailableDays(doc.department, doc.specialty, doc.name);
            } else {
              availableDays = Array.from(new Set(availableDays));
            }

            return {
              id: `pdoc-${doc.id}`,
              name: doc.name,
              specialty: doc.specialty || 'General Physician',
              department: doc.department || 'General Medicine',
              departmentId: doc.department_id,
              experience: typeof doc.experience === 'number'
                ? `${doc.experience} years`
                : (doc.experience ? (String(doc.experience).toLowerCase().includes('years') ? doc.experience : `${doc.experience} years`) : '5 years'),
              rating: typeof doc.rating === 'number' ? doc.rating : (4.5 + (doc.id % 5) * 0.1),
              patientsServed: 500 + doc.id * 120,
              availability,
              availableDays,
              aiRecommendation: `Top specialist for ${doc.specialty || 'General Medicine'} sets and consultation.`,
              isAiRecommended: index < 3,
              avatar: avatars[index % avatars.length],
              email: `${doc.name.toLowerCase().replace(/[\s\.]+/g, '')}@nexacare.ai`,
              phone: doc.phone || '+1 555-0101'
            };
          });
          setApiDoctors(mapped);
          setSimpleRelatedDoctors(mapped);
        } else {
          setApiDoctors([]);
          setSimpleRelatedDoctors([]);
        }
      } catch (err) {
        console.error('Failed to load public doctors from API:', err);
        setApiDoctors([]);
        setSimpleRelatedDoctors([]);
      } finally {
        setDoctorsLoading(false);
      }
    };
    fetchDoctors();
  }, [selectedDepartmentId, simpleBookingDate, bookingDate, bookingMode, refreshTrigger]);

  // Keep selected slots in sync with the new fetched availabilities
  useEffect(() => {
    if (!simpleBookingDate || !simpleSelectedDoctorId) {
      setSimpleSelectedSlot('');
      return;
    }
    const doc = activeDoctors.find((d) => d.id === simpleSelectedDoctorId);
    if (doc) {
      const availableSlots = doc.availability.filter((time: string) => {
        const isBooked = appointments.some(app =>
          app.doctorName === doc.name &&
          app.date === simpleBookingDate &&
          normalizeTime(app.time) === normalizeTime(time) &&
          app.status !== 'Cancelled'
        );
        return !isBooked;
      });
      if (availableSlots.length > 0) {
        if (simpleSelectedSlot && !availableSlots.includes(simpleSelectedSlot)) {
          setSimpleSelectedSlot('');
        }
      } else {
        setSimpleSelectedSlot('');
      }
    }
  }, [apiDoctors, simpleSelectedDoctorId, simpleBookingDate, appointments]);

  // Sync simpleSelectedDoctor when simpleSelectedDoctorId or apiDoctors change
  useEffect(() => {
    if (!simpleSelectedDoctorId) {
      setSimpleSelectedDoctor(null);
      return;
    }
    const matchingDoc = apiDoctors.find((d) => d.id === simpleSelectedDoctorId);
    if (matchingDoc) {
      setSimpleSelectedDoctor(matchingDoc);
    } else {
      // Keep the selected doctor's details but clear their slots since they aren't working on this day
      setSimpleSelectedDoctor((prev) => prev ? { ...prev, availability: [] } : null);
    }
  }, [apiDoctors, simpleSelectedDoctorId]);

  useEffect(() => {
    if (departmentSelectionMode === 'manual') return;

    if (!simpleSymptomManual.trim() && !simpleSymptomType) {
      setSelectedDepartmentId(null);
      setSelectedDepartmentLabel('');
      setSimpleSelectedDoctorId('');
      setSimpleRelatedDoctors([]);
      setSimpleMapping(null);
      return;
    }

    const symptomText = simpleSymptomManual.trim();
    const resolution = symptomText
      ? getManualSymptomDepartmentResolution(symptomText)
      : getSymptomDepartmentResolution(simpleSymptomType || 'general');

    setSimpleMapping(resolution.mapping);

    if (resolution.departmentName) {
      const deptId = resolveDepartmentId(apiDepartments, resolution.departmentName);
      setSelectedDepartmentId(deptId);
      setSelectedDepartmentLabel(
        deptId ? resolveDepartmentLabel(apiDepartments, deptId) : resolution.departmentName
      );
    } else {
      setSelectedDepartmentId(null);
      setSelectedDepartmentLabel('');
    }
    setSimpleSelectedDoctorId('');
  }, [simpleSymptomManual, simpleSymptomType, apiDepartments, departmentSelectionMode]);

  useEffect(() => {
    if (!analysisResult) return;

    const deptId = analysisResult.department_id
      ?? (analysisResult.department
        ? resolveDepartmentId(apiDepartments, analysisResult.department)
        : null);

    if (deptId) {
      setSelectedDepartmentId(deptId);
      setSelectedDepartmentLabel(resolveDepartmentLabel(apiDepartments, deptId));
    }
  }, [analysisResult, apiDepartments]);

  useEffect(() => {
    if (bookingMode !== 'advanced' || !analysisResult || doctorsLoading) return;
    if (apiDoctors.length === 0) return;
    if (!selectedDoctorId || !apiDoctors.some((d) => d.id === selectedDoctorId)) {
      const suggested = analysisResult.suggestedDoctorId;
      const match = suggested ? apiDoctors.find((d) => d.id === suggested) : undefined;
      setSelectedDoctorId(match ? match.id : apiDoctors[0].id);
    }
  }, [apiDoctors, analysisResult, selectedDoctorId, bookingMode, doctorsLoading]);

  useEffect(() => {
    let doc = activeDoctors.find((d) => d.id === selectedDoctorId);
    if (!doc && analysisResult && analysisResult.suggestedDoctorId) {
      doc = activeDoctors.find(d => d.name.toLowerCase().includes(analysisResult.suggestedDoctorName.replace("Dr. ", "").trim().toLowerCase()));
    }
    if (!doc) doc = activeDoctors[0];
    if (doc) {
      let availableSlots: string[] = [];
      if (analysisResult && analysisResult.available_slots && analysisResult.available_slots.length > 0) {
        availableSlots = analysisResult.available_slots
          .filter((s: any) => s.appointment_date === bookingDate)
          .map((s: any) => s.appointment_time)
          .filter((time: string) => {
            const isBooked = appointments.some(app =>
              app.doctorName === doc.name &&
              app.date === bookingDate &&
              normalizeTime(app.time) === normalizeTime(time) &&
              app.status !== 'Cancelled'
            );
            return !isBooked;
          });
      } else {
        availableSlots = doc.availability.filter((time: string) => {
          const isBooked = appointments.some(app =>
            app.doctorName === doc.name &&
            app.date === bookingDate &&
            normalizeTime(app.time) === normalizeTime(time) &&
            app.status !== 'Cancelled'
          );
          return !isBooked;
        });
      }

      if (availableSlots.length > 0) {
        if (!availableSlots.includes(selectedSlot)) {
          setSelectedSlot(availableSlots[0]);
        }
      } else {
        setSelectedSlot('');
      }
    }
  }, [apiDoctors, selectedDoctorId, bookingDate, appointments, analysisResult]);

  const changeLang = (next: PortalLang) => setLang(next);

  // --- ACTIONS ---

  // Symptom Analysis Action
  const handleSymptomAnalyze = async () => {
    if (!symptomsInput.trim()) return;
    if (!patientName.trim()) {
      toast.error(copy.toasts.nameRequired);
      return;
    }
    if (!patientMobile || patientMobile.length !== 10 || !/^[6-9]\d{9}$/.test(patientMobile)) {
      setMobileError(copy.booking.mobileErrorStart);
      toast.error(copy.toasts.mobileInvalid);
      return;
    }
    setMobileError('');
    setIsAnalyzing(true);
    setAnalysisResult(null);

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "https://api-testing.nexacare360.com//api/v1";
      const payload = {
        symptoms: symptomsInput,
        patient_name: patientName,
        patient_phone: patientMobile,
        gender: patientGender,
        dob: patientDob
      };

      const response = await fetch(`${baseUrl}/public/ai/analyze-symptoms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const resData = await response.json();
      if (!response.ok || !resData.success) {
        throw new Error(resData.message || 'Failed to analyze symptoms');
      }

      const data = resData.data;

      const mapUrgency = (level: string): 'Low' | 'Medium' | 'High' | 'Critical' => {
        const l = (level || '').toLowerCase();
        if (l === 'critical') return 'Critical';
        if (l === 'high') return 'High';
        if (l === 'medium') return 'Medium';
        return 'Low';
      };

      // Map API response to our UI analysisResult structure
      const mappedResult = {
        urgency: mapUrgency(data.urgency_level),
        confidenceScore: Math.round((data.confidence_score || 0.85) * 100),
        specialty: data.specialty || 'General Practitioner',
        department: data.department || 'General Medicine',
        department_id: data.department_id ?? null,
        suggestedDoctorId: `pdoc-${data.suggested_doctor_id}`,
        suggestedDoctorName: data.suggested_doctor_name || 'Dr. Radhika Sawala',
        explanation: data.insights || 'Symptom analysis completed successfully.',
        insights: Array.isArray(data.insights) ? data.insights : (typeof data.insights === 'string' ? [data.insights] : []),
        available_slots: data.available_slots || []
      };

      setAnalysisResult(mappedResult);
      setSelectedDoctorId(mappedResult.suggestedDoctorId);

      // Default the date and slot
      if (mappedResult.available_slots.length > 0) {
        const firstSlot = mappedResult.available_slots[0];
        setBookingDate(firstSlot.appointment_date);
        setSelectedSlot(firstSlot.appointment_time);
      } else {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        setBookingDate(tomorrow.toISOString().split('T')[0]);
        setSelectedSlot('10:00 AM');
      }

      toast.success(copy.toasts.symptomDone);
    } catch (error: any) {
      console.error('Error analyzing symptoms:', error);
      showApiError(error, 'Failed to analyze symptoms');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Book Appointment Action
  const handleBookAppointment = async (
    doc: PatientDoctor,
    date: string,
    slot: string,
    symptomsText: string,
    urgencyLevel: 'Low' | 'Medium' | 'High' | 'Critical',
    skipApiCall = false
  ) => {
    if (!patientName.trim()) {
      toast.error(copy.toasts.nameRequired);
      return;
    }
    if (!patientMobile || patientMobile.length !== 10 || !/^[6-9]\d{9}$/.test(patientMobile)) {
      setMobileError(copy.booking.mobileErrorStart);
      toast.error(copy.toasts.mobileInvalid);
      return;
    }
    setMobileError('');

    if (!skipApiCall) {
      setIsBooking(true);
      const doctorId = parseInt(doc.id.replace('pdoc-', ''), 10) || 1;
      const convertTimeTo24h = (timeStr: string): string => {
        const match = timeStr.match(/^(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?$/i);
        if (!match) return timeStr;
        let [_, hoursStr, minutesStr, secondsStr, modifier] = match;
        let hours = parseInt(hoursStr, 10);
        const minutes = parseInt(minutesStr, 10);
        const seconds = secondsStr ? parseInt(secondsStr, 10) : 0;
        if (modifier && modifier.toUpperCase() === 'PM' && hours < 12) {
          hours += 12;
        }
        if (modifier && modifier.toUpperCase() === 'AM' && hours === 12) {
          hours = 0;
        }
        const pad = (num: number) => String(num).padStart(2, '0');
        return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
      };
      const timeSlot24h = convertTimeTo24h(slot);

      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "https://api-testing.nexacare360.com//api/v1";
        let response;
        let documentId = 0;

        if (bookingMode === 'advanced') {
          if (uploadedFile) {
            try {
              const formData = new FormData();
              formData.append('file', uploadedFile);
              formData.append('patient_phone', patientMobile);
              if (patientName) {
                formData.append('patient_name', patientName);
              }

              const uploadRes = await fetch(`${baseUrl}/public/appointments/upload-report`, {
                method: 'POST',
                body: formData,
              });

              const uploadData = await uploadRes.json();
              if (uploadRes.ok && uploadData.success) {
                documentId = uploadData.data?.document_id || 0;
              } else {
                throw new Error(uploadData.message || 'Failed to upload report');
              }
            } catch (uploadErr: any) {
              console.error('Error uploading report:', uploadErr);
              showApiError(uploadErr, 'Report upload error');
              setIsBooking(false);
              return;
            }
          }

          let bookingTimeISO;
          try {
            bookingTimeISO = new Date(`${date}T${timeSlot24h}`).toISOString();
          } catch (e) {
            bookingTimeISO = new Date().toISOString();
          }

          const payload = {
            patient_name: patientName,
            patient_phone: patientMobile,
            gender: patientGender,
            dob: patientDob,
            email: patientEmail || `${patientName.toLowerCase().replace(/\s+/g, '')}@example.com`,
            urgency_level: (urgencyLevel || 'low').toLowerCase(),
            specialty: doc.specialty || 'General Practitioner',
            confidence_score: analysisResult && analysisResult.confidenceScore ? (analysisResult.confidenceScore / 100) : 0.85,
            insights: analysisResult && analysisResult.explanation ? analysisResult.explanation : 'Symptom analysis completed',
            doctor_id: doctorId,
            booking_date: date,
            booking_time: timeSlot24h,
            document_id: documentId
          };

          response = await fetch(`${baseUrl}/public/appointments/book-ai`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          });
        } else {
          const payload = {
            patient_name: patientName,
            patient_phone: patientMobile,
            doctor_id: doctorId,
            date: date,
            time_slot: timeSlot24h,
            symptoms: symptomsText || "Fever and cough"
          };

          response = await fetch(`${baseUrl}/public/appointments/book`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          });
        }

        const responseData = await response.json();

        if (!response.ok || !responseData.success) {
          throw new Error(responseData.message || responseData.detail || 'Failed to book appointment via API');
        }
      } catch (error: any) {
        console.error('Error booking appointment:', error);
        showApiError(error, 'API Booking error');
        setIsBooking(false);
        return;
      }
    }

    // Check if the patient already exists in the patients list
    const existingPatient = patients.find(
      p => p.phone === patientMobile || p.name.toLowerCase() === patientName.trim().toLowerCase()
    );

    const patientId = existingPatient ? existingPatient.id : `P-${1000 + patients.length + 1}`;

    if (!existingPatient) {
      addPatient({
        name: patientName.trim(),
        age: 35,
        gender: patientGender,
        bloodType: 'O+',
        phone: patientMobile,
        email: patientEmail || `${patientName.trim().toLowerCase().replace(/\s+/g, '.')}@example.com`,
        address: 'Registered via Patient AI Assistant',
        lastVisit: date,
        status: 'Outpatient',
        room: 'Outpatient Clinic 1',
        primaryDoctor: doc.name,
        vitals: { heartRate: 75, bloodPressure: '120/80', temperature: '98.6°F', oxygenLevel: 98 },
        symptoms: symptomsText ? [symptomsText] : [],
        allergies: [],
        medications: []
      });
    }

    const newAppointment: PatientAppointment = {
      id: `PAPT-${Math.floor(Math.random() * 900) + 100}`,
      doctorName: doc.name,
      specialty: doc.specialty,
      department: doc.department,
      date: date,
      time: slot,
      status: 'Upcoming',
      symptoms: symptomsText || copy.generated.defaultSymptoms,
      urgency: urgencyLevel,
      aiConfidence: Math.floor(Math.random() * 15) + 84,
      aiRecommendations: [
        `Rest well and avoid strain before visiting ${doc.name}.`,
        'Keep previous health records handy.',
        'AI recommended tracking vitals 2 hours prior to slot.'
      ],
      reminderChannel: selectedReminderChannel,
      reminderSchedule: selectedReminderSchedule,
      reminderSent: true,
      avatar: doc.avatar
    };

    setAppointments(prev => [newAppointment, ...prev]);

    // Create a matching Reminder Log
    const newLog: ReminderLog = {
      id: `REML-${Math.floor(Math.random() * 900) + 100}`,
      patientName: patientName || copy.generated.patientPortalYou,
      doctorName: doc.name,
      channel: selectedReminderChannel,
      timeTrigger: selectedReminderSchedule as any,
      status: selectedReminderChannel === 'WhatsApp' ? 'Delivered' : 'Sent',
      messageBody: selectedReminderChannel === 'WhatsApp'
        ? copy.generated.reminderWhatsapp(doc.name, date, slot)
        : copy.generated.reminderSms(doc.name, date, slot),
      timestamp: new Date().toLocaleString()
    };

    setReminderLogs(prev => [newLog, ...prev]);
    setActiveWhatsAppReminder(newLog);

    // Call central bookAppointment context action to update Appointments Page calendar
    const centralSpecialty = doc.name === 'Dr. Alexander Ross' ? 'Cardiology' : doc.specialty.split(' (')[0];
    bookAppointment({
      patientId: patientId,
      patientName: patientName || 'Abhijeet Gujar',
      doctorName: doc.name,
      specialty: centralSpecialty,
      date: date,
      time: slot,
      status: 'Scheduled',
      type: 'Consultation',
      room: doc.name === 'Dr. Alexander Ross' ? 'Room 302' : 'Room 105',
      notes: symptomsText || 'Standard medical checkup mapped by AI assistant.'
    });

    // Reset symptom and patient details state
    setPatientName('');
    setPatientMobile('');
    setPatientGender('Male');
    setPatientDob('1995-01-01');
    setPatientEmail('');
    setSymptomsInput('');
    setAnalysisResult(null);
    setUploadedFile(null);
    setFileName('');
    setBookingDate('');
    setSelectedSlot('');

    // Reset simple booking wizard states
    setSimpleStep(1);
    setSimpleSymptomType('');
    setSimpleSymptomManual('');
    setSimpleSelectedDoctorId('');
    setSimpleSelectedDoctor(null);
    setSimpleBookingDate('');
    setSimpleSelectedSlot('');
    setSimpleRelatedDoctors([]);
    setSimpleMapping(null);

    setRefreshTrigger(prev => prev + 1);
    toast.success(copy.toasts.booked(doc.name));
    setIsBooking(false);
  };

  const resetSimpleWizard = () => {
    setSimpleStep(1);
    setSimpleSymptomType('');
    setSimpleSymptomManual('');
    setSimpleSelectedDoctorId('');
    setSimpleSelectedDoctor(null);
    setSimpleBookingDate('');
    setSimpleSelectedSlot('');
    setSimpleRelatedDoctors([]);
    setSimpleMapping(null);
    setSelectedDepartmentId(null);
    setSelectedDepartmentLabel('');
    setDepartmentSelectionMode('auto');
  };

  const handleSimpleNext = () => {
    if (simpleStep === 1) {
      if (!patientName.trim()) {
        toast.error(copy.toasts.nameRequired);
        return;
      }
      if (!validatePatientDetails(patientName, patientMobile)) {
        setMobileError(copy.booking.mobileErrorStart);
        toast.error(copy.toasts.mobileInvalid);
        return;
      }
      setMobileError('');
      setSimpleStep(2);
      return;
    }
    if (simpleStep === 2) {
      const manual = simpleSymptomManual.trim();
      if (!simpleSymptomType && !manual) return;
      const resolution = manual
        ? getManualSymptomDepartmentResolution(manual)
        : getSymptomDepartmentResolution(simpleSymptomType || 'general');
      if (!resolution.mapping && !resolution.departmentName) return;
      setSimpleMapping(resolution.mapping);
      setSimpleSelectedDoctorId('');
      setSimpleStep(3);
      return;
    }
    if (simpleStep === 3) {
      if (!simpleSelectedDoctorId) return;
      const doc = quickDoctorsSource.find((d) => d.id === simpleSelectedDoctorId);
      if (doc) {
        const dates = getAvailableDatesForDoctor(doc.availableDays);
        setSimpleBookingDate(dates[0] ?? '');
        setSimpleSelectedSlot(doc.availability[0] ?? '');
      }
      setSimpleStep(4);
      return;
    }
    if (simpleStep === 4) {
      if (!simpleBookingDate || !simpleSelectedSlot) return;
      setSimpleStep(5);
    }
  };

  const handleSimpleBack = () => {
    if (simpleStep > 1) setSimpleStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5);
  };

  const handleSimpleBook = async () => {
    if (!simpleSelectedDoctor || !simpleBookingDate || !simpleSelectedSlot) return;
    const symptomText = simpleSymptomManual.trim() || simpleSymptomType;
    const urgency: 'Low' | 'Medium' | 'High' | 'Critical' = simpleMapping?.urgency ?? 'Low';

    setIsBooking(true);

    const doctorId = parseInt(simpleSelectedDoctor.id.replace('pdoc-', ''), 10) || 1;

    const convertTimeTo24h = (timeStr: string): string => {
      const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
      if (!match) return timeStr;
      let [_, hoursStr, minutesStr, modifier] = match;
      let hours = parseInt(hoursStr, 10);
      const minutes = parseInt(minutesStr, 10);
      if (modifier.toUpperCase() === 'PM' && hours < 12) {
        hours += 12;
      }
      if (modifier.toUpperCase() === 'AM' && hours === 12) {
        hours = 0;
      }
      const pad = (num: number) => String(num).padStart(2, '0');
      return `${pad(hours)}:${pad(minutes)}:00`;
    };

    const timeSlot24h = convertTimeTo24h(simpleSelectedSlot);

    const payload = {
      patient_name: patientName,
      patient_phone: patientMobile,
      doctor_id: doctorId,
      date: simpleBookingDate,
      time_slot: timeSlot24h,
      symptoms: simpleSymptomLabel || "Fever and cough"
    };

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "https://api-testing.nexacare360.com//api/v1";
      const response = await fetch(`${baseUrl}/public/appointments/book`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const responseData = await response.json();

      if (!response.ok || !responseData.success) {
        throw new Error(responseData.message || responseData.detail || 'Failed to book appointment via API');
      }

      handleBookAppointment(
        simpleSelectedDoctor,
        simpleBookingDate,
        simpleSelectedSlot,
        simpleSymptomLabel,
        urgency,
        true
      );
      resetSimpleWizard();
    } catch (error: any) {
      console.error('Error booking appointment:', error);
      showApiError(error, 'API Booking error');
    } finally {
      setIsBooking(false);
    }
  };

  const canSimpleProceed = (): boolean => {
    if (simpleStep === 1) return validatePatientDetails(patientName, patientMobile);
    if (simpleStep === 2) return Boolean(simpleSymptomType || simpleSymptomManual.trim());
    if (simpleStep === 3) return Boolean(simpleSelectedDoctorId);
    if (simpleStep === 4) return Boolean(simpleBookingDate && simpleSelectedSlot);
    return true;
  };

  // Cancel Appointment Action
  const handleCancelAppointment = (id: string) => {
    setAppointments(prev =>
      prev.map(app => (app.id === id ? { ...app, status: 'Cancelled' } : app))
    );

    // Add cancellation reminder log
    const cancelledApp = appointments.find(a => a.id === id);
    if (cancelledApp) {
      const cancelLog: ReminderLog = {
        id: `REML-${Math.floor(Math.random() * 900) + 100}`,
        patientName: copy.generated.patientPortalYou,
        doctorName: cancelledApp.doctorName,
        channel: cancelledApp.reminderChannel,
        timeTrigger: '1 hour before',
        status: 'Cancelled',
        messageBody: copy.generated.cancelConfirmation(cancelledApp.doctorName, cancelledApp.date),
        timestamp: new Date().toLocaleString()
      };
      setReminderLogs(prev => [cancelLog, ...prev]);

      // Synchronize cancellation to central context
      const matchCentral = centralAppointments.find(
        c => c.doctorName === cancelledApp.doctorName &&
          c.date === cancelledApp.date &&
          c.time === cancelledApp.time
      );
      if (matchCentral) {
        updateAppointmentStatus(matchCentral.id, 'Cancelled');
      }
    }

    toast.success(copy.toasts.cancelled);
  };

  // Reschedule Appointment Action
  const handleRescheduleClick = (app: PatientAppointment) => {
    setReschedulingAppointment(app);
    setNewRescheduleDate(app.date);
    setNewRescheduleSlot(app.time);
  };

  const handleSaveReschedule = () => {
    if (!reschedulingAppointment) return;

    const todayStr = new Date().toISOString().split('T')[0];
    if (newRescheduleDate < todayStr) {
      toast.warning('Appointments can only be rescheduled to today or a future date.');
      return;
    }

    setAppointments(prev =>
      prev.map(app =>
        app.id === reschedulingAppointment.id
          ? { ...app, date: newRescheduleDate, time: newRescheduleSlot }
          : app
      )
    );

    // Log the reschedule reminder
    const rescheduleLog: ReminderLog = {
      id: `REML-${Math.floor(Math.random() * 900) + 100}`,
      patientName: copy.generated.patientPortalYou,
      doctorName: reschedulingAppointment.doctorName,
      channel: reschedulingAppointment.reminderChannel,
      timeTrigger: reschedulingAppointment.reminderSchedule as any,
      status: 'Rescheduled',
      messageBody: copy.generated.rescheduleUpdate(
        reschedulingAppointment.doctorName,
        newRescheduleDate,
        newRescheduleSlot
      ),
      timestamp: new Date().toLocaleString()
    };

    setReminderLogs(prev => [rescheduleLog, ...prev]);

    // Synchronize reschedule to central context
    const matchCentral = centralAppointments.find(
      c => c.doctorName === reschedulingAppointment.doctorName &&
        c.date === reschedulingAppointment.date &&
        c.time === reschedulingAppointment.time
    );
    if (matchCentral) {
      rescheduleAppointment(matchCentral.id, newRescheduleDate, newRescheduleSlot);
    }

    setReschedulingAppointment(null);
    toast.success(copy.toasts.rescheduled);
  };

  // Chatbot Send Message Action
  const handleChatbotSend = (text: string) => {
    const messageToSend = text || chatbotInput;
    if (!messageToSend.trim()) return;

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: messageToSend,
      timestamp: copy.chat.justNow
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatbotInput('');
    setIsChatbotTyping(true);

    // Bot Response simulation
    setTimeout(() => {
      const response = getLocalizedBotResponse(lang, messageToSend);
      const localized = getPatientAIAssistantTranslations(lang);
      const botMsg: ChatMessage = {
        id: `msg-${Date.now() + 1}`,
        sender: 'bot',
        text: response.reply,
        timestamp: localized.chat.justNow
      };
      setChatMessages(prev => [...prev, botMsg]);
      setIsChatbotTyping(false);
    }, 1000);
  };

  // --- SIMULATION REMINDER CHANNELS ---

  // 1. WhatsApp Button Response Trigger
  const handleWhatsAppActionResponse = (logId: string, action: 'confirm' | 'reschedule' | 'cancel') => {
    setReminderLogs(prev =>
      prev.map(log => {
        if (log.id === logId) {
          let updatedStatus: ReminderLog['status'] = 'Delivered';
          if (action === 'confirm') updatedStatus = 'Confirmed';
          if (action === 'reschedule') updatedStatus = 'Rescheduled';
          if (action === 'cancel') updatedStatus = 'Cancelled';
          return { ...log, status: updatedStatus };
        }
        return log;
      })
    );

    // Also update the actual appointment status if there is a match
    const currentLog = reminderLogs.find(l => l.id === logId);
    if (currentLog) {
      if (action === 'confirm') {
        setAppointments(prev =>
          prev.map(app =>
            app.doctorName === currentLog.doctorName && app.status === 'Upcoming'
              ? { ...app, status: 'Upcoming', reminderSent: true } // Keep upcoming, flagged confirmed
              : app
          )
        );
        setWhatsappReplies(prev => ({
          ...prev,
          [logId]: copy.whatsappReplies.confirmed
        }));
        toast.success(copy.toasts.whatsappConfirmed);
      } else if (action === 'cancel') {
        setAppointments(prev =>
          prev.map(app =>
            app.doctorName === currentLog.doctorName && app.status === 'Upcoming'
              ? { ...app, status: 'Cancelled' }
              : app
          )
        );
        setWhatsappReplies(prev => ({
          ...prev,
          [logId]: copy.whatsappReplies.cancelled
        }));

        // Cancel central appointment context too
        const matchCentral = centralAppointments.find(
          c => c.doctorName === currentLog.doctorName && c.status === 'Scheduled'
        );
        if (matchCentral) {
          updateAppointmentStatus(matchCentral.id, 'Cancelled');
        }

        toast.success(copy.toasts.whatsappCancelled);
      } else if (action === 'reschedule') {
        const matchApp = appointments.find(a => a.doctorName === currentLog.doctorName && a.status === 'Upcoming');
        if (matchApp) {
          handleRescheduleClick(matchApp);
          setWhatsappReplies(prev => ({
            ...prev,
            [logId]: copy.whatsappReplies.rescheduling
          }));
        }
      }
    }
  };

  // 2. Voice Call Simulator triggers
  const startVoiceCallSimulation = (reminder: ReminderLog) => {
    setVoiceCallReminderId(reminder.id);
    setVoiceCallStatus('Dialing');
    setIsVoiceActive(true);
    setVoiceCallTimer(0);
    setVoiceCallLogs([
      { sender: 'bot', text: copy.voice.dialingTerminal, time: copy.voice.connecting }
    ]);

    setTimeout(() => {
      setVoiceCallStatus('Connected');
      setVoiceCallLogs([
        { sender: 'bot', text: copy.voice.greeting(reminder.doctorName), time: '0:01' }
      ]);
    }, 2500);
  };

  const handleVoiceCallDTMF = (digit: string) => {
    if (voiceCallStatus !== 'Connected') return;

    let replyText = '';
    let apptAction = '';

    if (digit === '1') {
      replyText = copy.voice.dtmfConfirm;
      apptAction = 'confirm';
    } else if (digit === '2') {
      replyText = copy.voice.dtmfReschedule;
      apptAction = 'reschedule';
    } else if (digit === '3') {
      replyText = copy.voice.dtmfCancel;
      apptAction = 'cancel';
    } else {
      replyText = copy.voice.dtmfUnrecognized;
    }

    setVoiceCallLogs(prev => [
      ...prev,
      { sender: 'user', text: copy.voice.keypadPressed(digit), time: `0:${voiceCallTimer < 10 ? '0' : ''}${voiceCallTimer}` },
      { sender: 'bot', text: replyText, time: `0:${voiceCallTimer + 1 < 10 ? '0' : ''}${voiceCallTimer + 1}` }
    ]);

    if (digit === '1' || digit === '3') {
      setTimeout(() => {
        setVoiceCallStatus('Completed');
        if (voiceCallReminderId) {
          handleWhatsAppActionResponse(voiceCallReminderId, apptAction as any);
        }
      }, 3000);
    } else if (digit === '2') {
      setTimeout(() => {
        setVoiceCallStatus('Completed');
        if (voiceCallReminderId) {
          const matchLog = reminderLogs.find(r => r.id === voiceCallReminderId);
          const matchApp = appointments.find(a => a.doctorName === matchLog?.doctorName && a.status === 'Upcoming');
          if (matchApp) {
            handleRescheduleClick(matchApp);
          }
        }
      }, 2000);
    }
  };

  const submitVoiceSpeech = () => {
    if (!voiceCallInput.trim() || voiceCallStatus !== 'Connected') return;
    const input = voiceCallInput.trim();

    setVoiceCallLogs(prev => [
      ...prev,
      { sender: 'user', text: input, time: `0:${voiceCallTimer < 10 ? '0' : ''}${voiceCallTimer}` }
    ]);
    setVoiceCallInput('');

    setTimeout(() => {
      let responseText = copy.voice.speechFallback;
      const lower = input.toLowerCase();

      if (lower.includes('yes') || lower.includes('confirm') || lower.includes('okay') || lower.includes('go ahead')) {
        responseText = copy.voice.speechConfirm;
        setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: copy.chat.justNow }]);
        setTimeout(() => {
          setVoiceCallStatus('Completed');
          if (voiceCallReminderId) handleWhatsAppActionResponse(voiceCallReminderId, 'confirm');
        }, 2000);
        return;
      }

      if (lower.includes('no') || lower.includes('cancel') || lower.includes('not coming')) {
        responseText = copy.voice.speechCancel;
        setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: copy.chat.justNow }]);
        setTimeout(() => {
          setVoiceCallStatus('Completed');
          if (voiceCallReminderId) handleWhatsAppActionResponse(voiceCallReminderId, 'cancel');
        }, 2000);
        return;
      }

      setVoiceCallLogs(prev => [...prev, { sender: 'bot', text: responseText, time: copy.chat.justNow }]);
    }, 1200);
  };

  const endVoiceCall = () => {
    setVoiceCallStatus('Completed');
    setTimeout(() => {
      setIsVoiceActive(false);
      setVoiceCallStatus('Idle');
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-800 text-base leading-relaxed antialiased flex flex-col" style={{ fontFamily: PORTAL_FONT_FAMILY }}>
      <style>{`html, body { overflow: auto !important; height: auto !important; position: static !important; } #root { overflow: auto !important; height: auto !important; position: static !important; } main { overflow: visible !important; height: auto !important; }`}</style>
      {/* Background Animated Gradients */}
      <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-indigo-50/60 via-cyan-50/20 to-transparent pointer-events-none z-0" />
      <div className="absolute top-[15%] right-[-8%] w-[450px] h-[450px] bg-purple-500/[0.03] rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-[45%] left-[-8%] w-[450px] h-[450px] bg-cyan-500/[0.03] rounded-full blur-[120px] pointer-events-none" />

      {/* Header Container */}
      <header className="sticky top-0 z-40 w-full border-b border-neutral-200/60 bg-white/70 backdrop-blur-xl px-6 py-3.5 shadow-sm shadow-neutral-200/40">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="shrink-0">
              <svg viewBox="0 0 100 100" className="h-10 w-10 drop-shadow-sm">
                <circle cx="50" cy="50" r="45" fill="white" stroke="#e2e8f0" strokeWidth="1.5" />
                <path d="M 18 68 A 36 36 0 0 0 78 78" fill="none" stroke="#0066cc" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 78 78 L 79 70 M 78 78 L 70 81" fill="none" stroke="#0066cc" strokeWidth="3" strokeLinecap="round" />
                <path d="M 82 32 A 36 36 0 0 0 22 22" fill="none" stroke="#22c55e" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 22 22 L 21 30 M 22 22 L 30 19" fill="none" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
                <g transform="translate(80, 22)">
                  <circle cx="0" cy="0" r="7" fill="#0066cc" />
                  <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
                </g>
                <path d="M 22 62 L 34 62 L 38 52 L 42 72 L 46 42 L 50 66 L 54 62 L 78 62" fill="none" stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <text x="50" y="44" fontFamily="sans-serif" fontSize="13.5" fontWeight="900" textAnchor="middle" fill="#0044aa">
                  Nexa<tspan fill="#22c55e">Care</tspan>
                </text>
                <text x="50" y="55" fontFamily="sans-serif" fontSize="11" fontWeight="800" textAnchor="middle" fill="#0066cc">
                  360
                </text>
                <text x="50" y="85" fontFamily="sans-serif" fontSize="4.5" fontWeight="800" letterSpacing="0.1" textAnchor="middle" fill="#64748b">
                  SMARTER CARE, BETTER OUTCOMES
                </text>
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-black tracking-tight text-neutral-900 flex items-center gap-1.5">
                NexaCare <span className="text-cyan-700 font-semibold text-[11px] py-0.5 px-1.5 rounded-md bg-cyan-50 border border-cyan-200">360 AI</span>
              </h1>
              <p className="text-xs text-neutral-500 font-medium">{copy.header.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 md:gap-3">
            <LanguageDropdown lang={lang} onChange={changeLang} variant="light" />
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-neutral-200/80 bg-neutral-50/80 text-xs shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-neutral-600 font-semibold font-mono">{copy.header.dispatch}</span>
            </div>
            <Button asChild className="h-9 px-5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white shadow-md shadow-neutral-900/10 text-xs font-semibold transition-all">
              <Link to="/patient/login">
                <LogIn size={14} />
                Login
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <ResponsiveLayout as="main" className="px-4 sm:px-6 lg:px-10 py-6 sm:py-8 relative z-10 space-y-6 sm:space-y-8" fullWidth padding="none">

        {/* --- HERO SECTION --- */}
        <section className="relative rounded-3xl overflow-hidden border border-neutral-200/60 bg-gradient-to-br from-white via-indigo-50/20 to-cyan-50/15 p-6 md:p-10 shadow-xl shadow-indigo-500/5 backdrop-blur-md">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-500/[0.03] rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-cyan-500/[0.03] rounded-full blur-[100px] pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-500/10 bg-indigo-50/60 text-[11px] font-bold tracking-widest text-indigo-600 uppercase backdrop-blur-sm">
                <Sparkles className="h-3 w-3" />
                {copy.hero.tag}
              </div>

              <div className="space-y-4">
                <h2 className="text-4xl md:text-[3.25rem] font-black text-neutral-900 leading-[1.1] tracking-tight">
                  {copy.hero.title}
                </h2>
                <p className="text-base md:text-lg text-neutral-500 font-medium max-w-xl leading-relaxed">
                  {copy.hero.description}
                </p>
              </div>

              {/* CTA Button */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={() => setShowChatbot(true)}
                  className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-700 hover:to-indigo-600 rounded-2xl text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" />
                  {copy.hero.chatWithBot}
                </button>
                <button
                  type="button"
                  onClick={() => { setBookingMode('quick'); document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' }); }}
                  className="px-6 py-3 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-sm font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm"
                >
                  Book Appointment
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
                {[
                  { icon: <Sparkles className="h-3 w-3" />, label: 'AI Triage' },
                  { icon: <Clock className="h-3 w-3" />, label: '24/7 Support' },
                  { icon: <Calendar className="h-3 w-3" />, label: 'Instant Booking' },
                  { icon: <Languages className="h-3 w-3" />, label: 'Multi-language' },
                ].map((badge, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                    <span className="text-indigo-500">{badge.icon}</span>
                    {badge.label}
                  </span>
                ))}
              </div>
            </div>

            {/* AI Assistant Preview Card */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-[360px] rounded-3xl border border-neutral-200/60 bg-white/80 p-6 shadow-xl shadow-neutral-200/50 relative overflow-hidden group backdrop-blur-sm">
                <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-indigo-500/[0.03] to-transparent pointer-events-none" />

                <div className="flex flex-col items-center py-4 text-center space-y-5">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-full bg-gradient-to-br from-indigo-50 to-cyan-50 flex items-center justify-center border border-indigo-100/80 relative z-10 shadow-lg shadow-indigo-500/10">
                      <Stethoscope className="h-9 w-9 text-indigo-600" />
                    </div>
                    <div className="absolute inset-0 rounded-full border-2 border-indigo-400/15 animate-ping opacity-30 scale-125 z-0" />
                    <div className="absolute inset-0 rounded-full border-2 border-cyan-400/10 animate-ping opacity-20 scale-[1.6] z-0" />
                    <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center z-20">
                      <Check className="h-3 w-3 text-white" />
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-sm font-black text-neutral-900">{copy.hero.clinicalAgentTitle}</h4>
                    <p className="text-xs text-neutral-500 w-56 leading-relaxed mx-auto">
                      {copy.hero.clinicalAgentDesc}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-neutral-400 font-medium">
                    <span className="flex items-center gap-1"><Activity className="h-3 w-3 text-emerald-500" /> Live Analysis</span>
                    <span className="h-1 w-1 rounded-full bg-neutral-300" />
                    <span className="flex items-center gap-1"><ShieldAlert className="h-3 w-3 text-indigo-500" /> HIPAA Secure</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- HOW IT WORKS STRIP --- */}
        <section className="rounded-2xl border border-neutral-200/60 bg-white/80 backdrop-blur-sm p-5 md:p-6 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6">
            {[
              { step: '01', icon: <MessageSquare className="h-5 w-5" />, title: 'Describe Symptoms', desc: 'Type or speak your health concerns in any language' },
              { step: '02', icon: <Sparkles className="h-5 w-5" />, title: 'AI Maps Specialists', desc: 'Our AI triages and matches you to the right department' },
              { step: '03', icon: <Calendar className="h-5 w-5" />, title: 'Book Instantly', desc: 'Confirm your slot with live WhatsApp/SMS reminders' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-4 p-3 rounded-xl hover:bg-neutral-50/80 transition-colors">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0 text-indigo-600">
                  {item.icon}
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Step {item.step}</span>
                  </div>
                  <h4 className="text-sm font-bold text-neutral-900">{item.title}</h4>
                  <p className="text-xs text-neutral-500 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* --- APPOINTMENT BOOKING TOGGLE + FORMS --- */}
        <section id="booking" className="w-full flex flex-col gap-6 text-left" aria-label="Appointment booking">

          {/* Mode selector - Attractive Dual Cards */}
          <div className="w-full space-y-3">
            <p className="text-center text-xs text-neutral-500 font-semibold">
              {copy.bookingToggle.selectPrompt}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setBookingMode('quick')}
                aria-pressed={bookingMode === 'quick'}
                className={`group relative flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all duration-300 overflow-hidden ${bookingMode === 'quick'
                  ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 via-white to-emerald-50/50 shadow-lg shadow-emerald-500/10'
                  : 'border-neutral-200/80 bg-white hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-500/5'
                  }`}
              >
                {bookingMode === 'quick' && (
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.03] to-transparent pointer-events-none" />
                )}
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${bookingMode === 'quick'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                  : 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100'
                  }`}>
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="min-w-0 relative z-10">
                  <span className={`block text-base font-black transition-colors ${bookingMode === 'quick' ? 'text-emerald-800' : 'text-neutral-900 group-hover:text-neutral-800'}`}>
                    {copy.bookingToggle.quickButton}
                  </span>
                  <span className="block text-[11px] text-neutral-500 font-medium mt-0.5">
                    {copy.simpleBooking.sectionSubtitle}
                  </span>
                </div>
                {bookingMode === 'quick' && (
                  <div className="absolute top-3 right-3">
                    <span className="h-5 w-5 rounded-full bg-emerald-500 flex items-center justify-center">
                      <Check className="h-3 w-3 text-white" />
                    </span>
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => setBookingMode('advanced')}
                aria-pressed={bookingMode === 'advanced'}
                className={`group relative flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all duration-300 overflow-hidden ${bookingMode === 'advanced'
                  ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 via-white to-indigo-50/50 shadow-lg shadow-indigo-500/10'
                  : 'border-neutral-200/80 bg-white hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/5'
                  }`}
              >
                {bookingMode === 'advanced' && (
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.03] to-transparent pointer-events-none" />
                )}
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${bookingMode === 'advanced'
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/25'
                  : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                  }`}>
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0 relative z-10">
                  <span className={`block text-base font-black transition-colors ${bookingMode === 'advanced' ? 'text-indigo-800' : 'text-neutral-900 group-hover:text-neutral-800'}`}>
                    {copy.bookingToggle.advancedButton}
                  </span>
                  <span className="block text-[11px] text-neutral-500 font-medium mt-0.5">
                    {copy.advancedBooking.sectionSubtitle}
                  </span>
                </div>
                {bookingMode === 'advanced' && (
                  <div className="absolute top-3 right-3">
                    <span className="h-5 w-5 rounded-full bg-indigo-500 flex items-center justify-center">
                      <Check className="h-3 w-3 text-white" />
                    </span>
                  </div>
                )}
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {bookingMode === 'quick' && (
              <motion.div
                key="quick-booking"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                {/* --- QUICK BOOKING --- */}
                <article className="w-full rounded-2xl border border-neutral-200/60 bg-white/90 backdrop-blur-sm p-6 md:p-8 shadow-md shadow-neutral-200/30">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-neutral-100">
                    <div>
                      <h3 className="text-lg font-black uppercase tracking-wider text-neutral-900">
                        {copy.simpleBooking.sectionTitle}
                      </h3>
                      <p className="text-xs text-neutral-500 font-medium mt-1">{copy.simpleBooking.sectionSubtitle}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-bold py-1 px-2.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      {copy.simpleBooking.quickBadge}
                    </span>
                  </div>

                  <div className="space-y-5 pt-5">
                    {/* Patient Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[11px] uppercase font-bold text-neutral-400 tracking-widest block">
                          {copy.booking.patientName}
                        </label>
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value.replace(/^\s+/, ''))}
                          placeholder={copy.booking.patientNamePlaceholder}
                          className="w-full bg-neutral-50/60 border border-neutral-200/80 rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/10 placeholder-neutral-400 transition-all"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[11px] uppercase font-bold text-neutral-400 tracking-widest block">
                          {copy.booking.mobile}
                        </label>
                        <input
                          type="tel"
                          value={patientMobile}
                          onChange={(e) => {
                            let value = e.target.value.replace(/\D/g, '');
                            while (value.length > 0 && !['6', '7', '8', '9'].includes(value.charAt(0))) {
                              value = value.substring(1);
                            }
                            const finalValue = value.slice(0, 10);
                            setPatientMobile(finalValue);
                            if (finalValue.length > 0 && finalValue.length < 10) {
                              setMobileError(copy.booking.mobileError10);
                            } else {
                              setMobileError('');
                            }
                          }}
                          placeholder={copy.booking.mobilePlaceholder}
                          className={`w-full bg-neutral-50/60 border ${mobileError ? 'border-rose-400' : 'border-neutral-200/80 focus:border-emerald-400'} rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/10 placeholder-neutral-400 transition-all`}
                        />
                        {mobileError && <p className="text-xs text-rose-500 font-semibold">{mobileError}</p>}
                      </div>
                    </div>

                    {/* Symptoms */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] uppercase font-bold text-neutral-400 tracking-widest block">
                        {copy.simpleBooking.symptomTypeLabel}
                      </label>
                      <textarea
                        rows={2}
                        value={simpleSymptomManual}
                        onChange={(e) => {
                          setSimpleSymptomManual(e.target.value);
                          setDepartmentSelectionMode('auto');
                          if (e.target.value.trim()) setSimpleSymptomType('');
                        }}
                        placeholder={copy.simpleBooking.manualSymptomPlaceholder}
                        className="w-full bg-neutral-50/60 border border-neutral-200/80 rounded-xl p-3 text-sm font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/10 placeholder-neutral-400 leading-relaxed transition-all"
                      />
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {copy.simpleBooking.symptomTypes.map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => { setDepartmentSelectionMode('auto'); setSimpleSymptomType(opt.key); setSimpleSymptomManual(''); }}
                            className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition-all ${simpleSymptomType === opt.key
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                              : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-emerald-300'
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Doctor Selection */}
                    {(() => {
                      const symptomText = simpleSymptomManual.trim();
                      if (!symptomText && !simpleSymptomType) {
                        return null;
                      }
                      const docList = simpleRelatedDoctors;

                      if (!simpleMapping) {
                        return (
                          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-3">
                            <p className="text-sm text-rose-800 font-semibold leading-relaxed">
                              We couldn't identify the appropriate medical specialization for the entered symptoms. Please enter more specific symptoms or select a specialist manually.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDepartmentSelectionMode('auto');
                                  setSimpleSymptomManual('');
                                  setSimpleSymptomType('');
                                  setSelectedDepartmentId(null);
                                  setSelectedDepartmentLabel('');
                                }}
                                className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-700 hover:bg-rose-100/50 transition-all shadow-sm"
                              >
                                Clear Symptoms
                              </button>
                              <select
                                onChange={(e) => {
                                  const deptId = Number(e.target.value);
                                  if (!deptId) return;
                                  const dept = apiDepartments.find((d) => d.department_id === deptId);
                                  if (!dept) return;
                                  selectDepartmentById(deptId, 'manual');
                                  setSimpleMapping({
                                    keywords: [],
                                    department: dept.department_name,
                                    specialty: dept.department_name,
                                    urgency: 'Medium',
                                    confidenceScore: 100,
                                    explanation: `Manually selected ${dept.department_name} department.`,
                                    suggestedDoctorId: '',
                                    alternativeDoctorId: '',
                                    slots: [],
                                    insights: [`User manually selected ${dept.department_name} specialty.`],
                                  });
                                }}
                                className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-extrabold text-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-sm"
                                value=""
                              >
                                <option value="" disabled>Select Specialization Manually</option>
                                {apiDepartments.map((dept) => (
                                  <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      }

                      if (docList.length === 0) {
                        return (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                            {selectedDepartmentLabel && (
                              <p className="text-sm font-semibold text-emerald-800">
                                Showing Doctors for: {selectedDepartmentLabel}
                              </p>
                            )}
                            {doctorsLoading ? (
                              <div className="flex items-center gap-2 text-sm text-neutral-600">
                                <RefreshCw className="h-4 w-4 animate-spin" />
                                Loading doctors...
                              </div>
                            ) : (
                              <p className="text-sm text-amber-800 font-semibold leading-relaxed">
                                {simpleBookingDate
                                  ? "No doctors available in this department for the selected date. Please try again later or contact the hospital for assistance."
                                  : "No doctors available in this department. Please try again later or contact the hospital for assistance."}
                              </p>
                            )}
                            <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setDepartmentSelectionMode('auto');
                                  setSimpleSymptomManual('');
                                  setSimpleSymptomType('');
                                  setSelectedDepartmentId(null);
                                  setSelectedDepartmentLabel('');
                                }}
                                className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-700 hover:bg-amber-100/50 transition-all shadow-sm"
                              >
                                Change Symptoms
                              </button>
                              <select
                                onChange={(e) => {
                                  const deptId = Number(e.target.value);
                                  if (!deptId) return;
                                  const dept = apiDepartments.find((d) => d.department_id === deptId);
                                  if (!dept) return;
                                  selectDepartmentById(deptId, 'manual');
                                  setSimpleMapping({
                                    keywords: [],
                                    department: dept.department_name,
                                    specialty: dept.department_name,
                                    urgency: 'Medium',
                                    confidenceScore: 100,
                                    explanation: `Manually selected ${dept.department_name} department.`,
                                    suggestedDoctorId: '',
                                    alternativeDoctorId: '',
                                    slots: [],
                                    insights: [`User manually selected ${dept.department_name} specialty.`],
                                  });
                                }}
                                className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-extrabold text-amber-800 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-sm"
                                value=""
                              >
                                <option value="" disabled>Select Specialization Manually</option>
                                {apiDepartments.map((dept) => (
                                  <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                ))}
                              </select>
                              <a
                                href="tel:+911145678900"
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-all shadow-sm text-center flex items-center justify-center gap-1.5"
                              >
                                Contact Hospital Support
                              </a>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-2">
                          {selectedDepartmentLabel && (
                            <p className="text-sm font-semibold text-emerald-800">
                              Showing Doctors for: {selectedDepartmentLabel}
                            </p>
                          )}
                          {doctorsLoading && (
                            <div className="flex items-center gap-2 text-sm text-neutral-600">
                              <RefreshCw className="h-4 w-4 animate-spin" />
                              Loading doctors...
                            </div>
                          )}
                          <label className="text-xs uppercase font-bold text-neutral-500 tracking-wider block">
                            {copy.simpleBooking.selectDoctor}
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {docList.map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => {
                                  setSimpleSelectedDoctorId(doc.id);
                                  setSimpleSelectedDoctor(doc);
                                  setSimpleBookingDate('');
                                  setSimpleSelectedSlot('');
                                }}
                                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${simpleSelectedDoctorId === doc.id
                                  ? 'border-emerald-500 bg-emerald-50 shadow-sm'
                                  : 'border-neutral-200 bg-white hover:border-emerald-300'
                                  }`}
                              >
                                {brokenImages[doc.id] ? (
                                  <div className="h-10 w-10 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center shrink-0">
                                    <span className="text-emerald-700 font-bold text-sm">
                                      {doc.name.split(' ').map((n) => n[0]).join('')}
                                    </span>
                                  </div>
                                ) : (
                                  <img
                                    src={doc.avatar}
                                    alt={doc.name}
                                    onError={() => setBrokenImages((prev) => ({ ...prev, [doc.id]: true }))}
                                    className="h-10 w-10 rounded-lg object-cover border border-neutral-200 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <span className="block text-sm font-bold text-neutral-900 truncate">{doc.name}</span>
                                  <span className="block text-xs text-emerald-700 font-semibold truncate">{doc.specialty}</span>
                                  <span className="block text-xs text-neutral-500 truncate">Experience: {doc.experience}</span>
                                  {doc.availableDays && doc.availableDays.length > 0 && (
                                    <span className="block text-xs text-neutral-400 mt-0.5">
                                      {doc.availableDays.join(' · ')}
                                    </span>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Day — shown only after doctor selected */}
                    {simpleSelectedDoctor && (
                      <div className="space-y-2 pt-2 border-t border-neutral-100">
                        {/* Available Days (Interactive Calendar) */}
                        <div className="space-y-2">
                          <label className="text-xs uppercase font-bold text-neutral-500 tracking-wider block">
                            {copy.simpleBooking.selectDate}
                          </label>
                          <input
                            type="date"
                            value={simpleBookingDate}
                            onChange={(e) => {
                              setSimpleBookingDate(e.target.value);
                              setSimpleSelectedSlot('');
                            }}
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-2.5 text-base font-extrabold text-neutral-800 focus:outline-none focus:bg-white focus:border-emerald-500 font-mono shadow-sm transition-all"
                          />
                          {(() => {
                            if (!simpleBookingDate) return null;
                            const selectedDayName = getDayName(simpleBookingDate);
                            const isAvailable = !simpleSelectedDoctor.availableDays ||
                              simpleSelectedDoctor.availableDays.length === 0 ||
                              simpleSelectedDoctor.availableDays.includes(selectedDayName);
                            if (!isAvailable) {
                              return (
                                <p className="text-xs text-rose-500 font-bold mt-1">
                                  Doctor is not available on this day. Available days: {simpleSelectedDoctor.availableDays?.join(', ')}
                                </p>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      </div>
                    )}

                    {/* Time Slots — shown only after date is selected */}
                    {simpleSelectedDoctor && simpleBookingDate && (
                      <div className="space-y-2 pt-2 border-t border-neutral-100">
                        <div className="space-y-2">
                          <label className="text-xs uppercase font-bold text-neutral-500 tracking-wider block">
                            {copy.simpleBooking.selectTime}
                          </label>
                          {simpleSelectedDoctor.availability.length === 0 ? (
                            <p className="text-sm text-rose-500 font-semibold">{copy.simpleBooking.noSlots}</p>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {(() => {
                                const availableSlots = simpleSelectedDoctor.availability.filter((slot) => {
                                  const isBooked = appointments.some(app =>
                                    app.doctorName === simpleSelectedDoctor.name &&
                                    app.date === simpleBookingDate &&
                                    normalizeTime(app.time) === normalizeTime(slot) &&
                                    app.status !== 'Cancelled'
                                  );
                                  return !isBooked;
                                });
                                if (availableSlots.length === 0) {
                                  return <p className="text-sm text-rose-500 font-semibold">No slots available for this day</p>;
                                }
                                return availableSlots.map((slot) => (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => setSimpleSelectedSlot(slot)}
                                    className={`px-3 py-2 rounded-xl border text-sm font-bold font-mono transition-all ${simpleSelectedSlot === slot
                                      ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                      : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-emerald-300'
                                      }`}
                                  >
                                    {slot}
                                  </button>
                                ));
                              })()}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Book Button */}
                    <div className="pt-2 border-t border-neutral-100">
                      <Button
                        onClick={handleSimpleBook}
                        disabled={
                          isBooking ||
                          !validatePatientDetails(patientName, patientMobile) ||
                          !(simpleSymptomType || simpleSymptomManual.trim()) ||
                          !simpleSelectedDoctorId ||
                          !simpleBookingDate ||
                          !simpleSelectedSlot ||
                          !!(simpleSelectedDoctor &&
                            simpleSelectedDoctor.availableDays &&
                            simpleSelectedDoctor.availableDays.length > 0 &&
                            !simpleSelectedDoctor.availableDays.includes(getDayName(simpleBookingDate)))
                        }
                        className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {isBooking ? (
                          <>
                            <RefreshCw size={16} className="animate-spin text-white" />
                            {lang === 'hi' ? 'बुकिंग हो रही है...' : lang === 'mr' ? 'बुकिंग होत आहे...' : 'Booking...'}
                          </>
                        ) : (
                          <>
                            <CheckCircle className="h-4 w-4" />
                            {copy.simpleBooking.bookButton}
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              </motion.div>
            )}


            {bookingMode === 'advanced' && (
              <motion.div
                key="advanced-booking"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
              >
                {/* --- ADVANCED AI BOOKING --- */}
                <article className="w-full rounded-2xl border border-neutral-200 bg-white p-6 md:p-8 shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-6 border-b border-neutral-100">
                    <div>
                      <h3 className="text-xl font-extrabold uppercase tracking-wide text-neutral-900">
                        {copy.advancedBooking.sectionTitle}
                      </h3>
                      <p className="text-base text-neutral-500 font-medium mt-1">{copy.advancedBooking.sectionSubtitle}</p>
                    </div>
                    <span className="shrink-0 text-sm font-bold py-1 px-3 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200">
                      {copy.booking.nlpBadge}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 w-full pt-6">
                    {/* Left: symptom form */}
                    <div className="lg:col-span-7">
                      <div className="space-y-5 text-left h-full">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                              {copy.booking.patientName}
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={patientName}
                                onChange={(e) => setPatientName(e.target.value.replace(/^\s+/, ''))}
                                placeholder={copy.booking.patientNamePlaceholder}
                                className="w-full bg-neutral-50/50 border border-neutral-200 rounded-2xl px-4 py-3.5 text-base font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-neutral-400 leading-relaxed shadow-sm transition-all"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                              {copy.booking.mobile}
                            </label>
                            <div className="relative">
                              <input
                                type="tel"
                                value={patientMobile}
                                onChange={(e) => {
                                  let value = e.target.value.replace(/\D/g, '');
                                  while (value.length > 0 && !['6', '7', '8', '9'].includes(value.charAt(0))) {
                                    value = value.substring(1);
                                  }
                                  const finalValue = value.slice(0, 10);
                                  setPatientMobile(finalValue);
                                  if (finalValue.length < 10) {
                                    setMobileError(copy.booking.mobileError10);
                                  } else {
                                    setMobileError('');
                                  }
                                }}
                                placeholder={copy.booking.mobilePlaceholder}
                                className={`w-full bg-neutral-50/50 border ${mobileError ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500' : 'border-neutral-200 focus:border-indigo-500 focus:ring-indigo-500'} rounded-2xl px-4 py-3.5 text-base font-medium text-neutral-900 focus:outline-none focus:ring-1 placeholder-neutral-400 leading-relaxed shadow-sm transition-all`}
                              />
                            </div>
                            {mobileError && (
                              <p className="text-base text-rose-500 font-bold block mt-1">{mobileError}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-2">
                            <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                              Gender
                            </label>
                            <select
                              value={patientGender}
                              onChange={(e: any) => setPatientGender(e.target.value)}
                              className="w-full bg-neutral-50/50 border border-neutral-200 rounded-2xl px-4 py-3.5 text-base font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm transition-all"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>

                          <div className="space-y-2">
                            <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                              Date of Birth
                            </label>
                            <input
                              type="date"
                              value={patientDob}
                              onChange={(e) => setPatientDob(e.target.value)}
                              max={new Date().toISOString().split('T')[0]}
                              className="w-full bg-neutral-50/50 border border-neutral-200 rounded-2xl px-4 py-3.5 text-base font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono shadow-sm transition-all"
                            />
                          </div>

                          <div className="space-y-2">
                            <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                              Email
                            </label>
                            <input
                              type="email"
                              value={patientEmail}
                              onChange={(e) => setPatientEmail(e.target.value)}
                              placeholder="patient@example.com"
                              className="w-full bg-neutral-50/50 border border-neutral-200 rounded-2xl px-4 py-3.5 text-base font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-neutral-400 shadow-sm transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-base uppercase font-bold text-neutral-500 tracking-wider block">
                            {copy.booking.complaint}
                          </label>
                          <div className="relative">
                            <textarea
                              rows={4}
                              value={symptomsInput}
                              onChange={(e) => setSymptomsInput(e.target.value)}
                              placeholder={copy.booking.complaintPlaceholder}
                              className="w-full bg-neutral-50/50 border border-neutral-200 rounded-2xl p-4 text-base font-medium text-neutral-900 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder-neutral-400 leading-relaxed"
                            />

                            <button
                              type="button"
                              onClick={() => {
                                setSymptomsInput(copy.dictatedSymptomText);
                                toast.success(copy.toasts.dictatedAdded);
                              }}
                              className="absolute bottom-4 right-4 h-8 w-8 rounded-full bg-neutral-50 border border-neutral-200 hover:border-indigo-500/50 flex items-center justify-center text-neutral-500 hover:text-indigo-605 transition-colors shadow-sm cursor-pointer"
                              title={copy.booking.voiceSimTitle}
                            >
                              <Mic className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Clickable Quick-Fill Demo Chips */}
                          <div className="space-y-1.5 pt-1 text-left">
                            <span className="text-base font-bold text-neutral-400 uppercase tracking-wider block">
                              {copy.booking.sampleHint}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {copy.samples.map((sample, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    setSymptomsInput(sample.text);
                                    toast.success(copy.toasts.sampleLoaded(sample.label));
                                  }}
                                  className="px-2.5 py-1.5 bg-neutral-50 hover:bg-indigo-50 border border-neutral-200 hover:border-indigo-200 rounded-xl text-base font-semibold text-neutral-600 hover:text-indigo-600 transition-all cursor-pointer shadow-sm active:scale-95 flex items-center gap-1"
                                >
                                  {sample.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2">
                          <Button
                            onClick={handleSymptomAnalyze}
                            disabled={isAnalyzing || !symptomsInput.trim()}
                            className="w-full py-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-base text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/15"
                          >
                            {isAnalyzing ? (
                              <>
                                <RefreshCw size={16} className="animate-spin text-white" />
                                {copy.booking.analyzeLoading}
                              </>
                            ) : (
                              <>
                                <Sparkles size={16} className="text-white" />
                                {copy.booking.analyzeButton}
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Right: diagnostic console */}
                    <div className="lg:col-span-5">
                      <AnimatePresence mode="wait">
                        {!analysisResult ? (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            className="h-full min-h-[420px] lg:min-h-full rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 p-8 flex flex-col items-center justify-center text-center space-y-4"
                          >
                            <div className="h-16 w-16 rounded-full bg-neutral-50 border border-neutral-200 flex items-center justify-center text-neutral-400 shadow-inner">
                              <Activity className="h-6 w-6" />
                            </div>
                            <div className="space-y-1">
                              <h4 className="text-base font-black text-neutral-700">{copy.booking.consoleIdleTitle}</h4>
                              <p className="text-base text-neutral-500 max-w-[240px] leading-relaxed">
                                {copy.booking.consoleIdleDesc}
                              </p>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 15 }}
                            className="rounded-3xl border border-indigo-500/10 bg-indigo-50/30 p-6 md:p-8 shadow-md space-y-6 text-left"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0 border border-indigo-500/20">
                                <Activity className="h-4 w-4 text-indigo-600" />
                              </div>
                              <div>
                                <h4 className="text-base font-black text-neutral-900">{copy.booking.assessmentTitle}</h4>
                                <p className="text-base text-neutral-500">{copy.booking.assessmentSubtitle}</p>
                              </div>
                            </div>

                            {/* Urgency Badge & Confidence */}
                            <div className="grid grid-cols-2 gap-3 text-left">
                              <div className="p-3 rounded-2xl bg-white border border-neutral-200/85 shadow-sm">
                                <span className="text-sm uppercase text-neutral-400 font-bold block mb-1">{copy.booking.triageLevel}</span>
                                <span className={`text-base font-black tracking-wide uppercase ${analysisResult.urgency === 'Critical' ? 'text-rose-600' :
                                  analysisResult.urgency === 'High' ? 'text-amber-600' :
                                    analysisResult.urgency === 'Medium' ? 'text-cyan-605' : 'text-emerald-600'
                                  } flex items-center gap-1`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${analysisResult.urgency === 'Critical' ? 'bg-rose-500 animate-ping' :
                                    analysisResult.urgency === 'High' ? 'bg-amber-500' : 'bg-cyan-500'
                                    }`} />
                                  {copy.status.urgency[analysisResult.urgency as 'Low' | 'Medium' | 'High' | 'Critical']}
                                </span>
                              </div>

                              <div className="p-3 rounded-2xl bg-white border border-neutral-200/85 shadow-sm">
                                <span className="text-sm uppercase text-neutral-400 font-bold block mb-1">{copy.booking.aiMatchScore}</span>
                                <span className="text-base font-black text-indigo-600 font-mono">
                                  {analysisResult.confidenceScore}{copy.common.percent} {copy.booking.confidenceSuffix}
                                </span>
                              </div>
                            </div>

                            {/* Mapped Department */}
                            <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/85 space-y-1 shadow-sm">
                              <span className="text-sm uppercase text-neutral-400 font-bold block">{copy.booking.targetSpecialty}</span>
                              <p className="text-base font-bold text-neutral-900 leading-relaxed">
                                {analysisResult.specialty} ({analysisResult.department})
                              </p>
                              <p className="text-base text-neutral-500 leading-relaxed mt-1">
                                {analysisResult.explanation}
                              </p>
                            </div>

                            {/* Recommendation Doctor Card */}
                            {(() => {
                              const manualMappingResult = symptomsInput.trim()
                                ? getManualSymptomDepartmentResolution(symptomsInput.trim())
                                : { mapping: null, departmentName: null };
                              const localMapping = manualMappingResult.mapping;
                              const hasDepartmentContext = Boolean(
                                selectedDepartmentId || analysisResult?.department || analysisResult?.department_id
                              );
                              const relatedDoctorsList = apiDoctors;

                              let matchedDoc = relatedDoctorsList.find((d) => d.id === selectedDoctorId);
                              if (!matchedDoc && analysisResult?.suggestedDoctorId) {
                                matchedDoc = relatedDoctorsList.find((d) =>
                                  d.id === analysisResult.suggestedDoctorId ||
                                  d.name.toLowerCase().includes(
                                    (analysisResult.suggestedDoctorName || '').replace('Dr. ', '').trim().toLowerCase()
                                  )
                                );
                              }
                              if (!matchedDoc) {
                                matchedDoc = relatedDoctorsList[0];
                              }

                              if (!localMapping && !hasDepartmentContext) {
                                return (
                                  <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 space-y-3 text-rose-900">
                                    <p className="text-sm font-semibold leading-relaxed">
                                      We couldn't identify the appropriate medical specialization for the entered symptoms. Please enter more specific symptoms or select a specialist manually.
                                    </p>
                                    <div className="flex flex-col sm:flex-row gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSymptomsInput('');
                                          setAnalysisResult(null);
                                          setSelectedDepartmentId(null);
                                          setSelectedDepartmentLabel('');
                                        }}
                                        className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-700 hover:bg-rose-100/50 transition-all shadow-sm"
                                      >
                                        Clear Symptoms
                                      </button>
                                      <select
                                        onChange={(e) => {
                                          const deptId = Number(e.target.value);
                                          if (!deptId) return;
                                          const dept = apiDepartments.find((d) => d.department_id === deptId);
                                          if (!dept) return;
                                          selectDepartmentById(deptId, 'manual');
                                          setAnalysisResult({
                                            urgency: 'Medium',
                                            confidenceScore: 100,
                                            specialty: dept.department_name,
                                            department: dept.department_name,
                                            department_id: dept.department_id,
                                            suggestedDoctorId: '',
                                            suggestedDoctorName: '',
                                            explanation: `Manually selected ${dept.department_name} department.`,
                                            insights: [`User manually selected ${dept.department_name} specialty.`],
                                            available_slots: []
                                          });
                                        }}
                                        className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-extrabold text-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-sm"
                                        value=""
                                      >
                                        <option value="" disabled>Select Specialization Manually</option>
                                        {apiDepartments.map((dept) => (
                                          <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                );
                              }

                              if (doctorsLoading) {
                                return (
                                  <div className="flex items-center gap-2 text-sm text-neutral-600 py-2">
                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                    Loading doctors...
                                  </div>
                                );
                              }

                              if (!matchedDoc || relatedDoctorsList.length === 0) {
                                return (
                                  <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-amber-900">
                                    {selectedDepartmentLabel && (
                                      <p className="text-sm font-semibold text-indigo-800">
                                        Showing Doctors for: {selectedDepartmentLabel}
                                      </p>
                                    )}
                                    <p className="text-sm font-semibold leading-relaxed">
                                      No doctors available in this department for the selected date. Please try again later or contact the hospital for assistance.
                                    </p>
                                    <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSymptomsInput('');
                                          setAnalysisResult(null);
                                          setSelectedDepartmentId(null);
                                          setSelectedDepartmentLabel('');
                                        }}
                                        className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-700 hover:bg-amber-100/50 transition-all shadow-sm"
                                      >
                                        Change Symptoms
                                      </button>
                                      <select
                                        onChange={(e) => {
                                          const deptId = Number(e.target.value);
                                          if (!deptId) return;
                                          const dept = apiDepartments.find((d) => d.department_id === deptId);
                                          if (!dept) return;
                                          selectDepartmentById(deptId, 'manual');
                                          setAnalysisResult({
                                            urgency: 'Medium',
                                            confidenceScore: 100,
                                            specialty: dept.department_name,
                                            department: dept.department_name,
                                            department_id: dept.department_id,
                                            suggestedDoctorId: '',
                                            suggestedDoctorName: '',
                                            explanation: `Manually selected ${dept.department_name} department.`,
                                            insights: [`User manually selected ${dept.department_name} specialty.`],
                                            available_slots: []
                                          });
                                        }}
                                        className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-extrabold text-amber-800 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-sm"
                                        value=""
                                      >
                                        <option value="" disabled>Select Specialization Manually</option>
                                        {apiDepartments.map((dept) => (
                                          <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                        ))}
                                      </select>
                                      <a
                                        href="tel:+911145678900"
                                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all shadow-sm text-center flex items-center justify-center gap-1.5"
                                      >
                                        Contact Hospital Support
                                      </a>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div className="space-y-4">
                                  {selectedDepartmentLabel && (
                                    <p className="text-sm font-semibold text-indigo-800">
                                      Showing Doctors for: {selectedDepartmentLabel}
                                    </p>
                                  )}
                                  <div>
                                    <label className="text-sm uppercase font-bold text-neutral-400 block mb-1.5">
                                      {copy.booking.recommendedSpecialist} / Choose Doctor
                                    </label>
                                    <select
                                      value={selectedDoctorId}
                                      onChange={(e) => {
                                        setSelectedDoctorId(e.target.value);
                                      }}
                                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-2 text-base text-neutral-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-bold mb-3 shadow-sm transition-all"
                                    >
                                      {relatedDoctorsList.map(d => (
                                        <option key={d.id} value={d.id}>
                                          {d.name} ({d.specialty})
                                        </option>
                                      ))}
                                    </select>

                                    <div className="p-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/50 flex items-center gap-3.5 shadow-sm">
                                      {brokenImages[matchedDoc.id] ? (
                                        <div className="h-10 w-10 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center shrink-0">
                                          <span className="text-indigo-600 font-bold text-base">
                                            {matchedDoc.name.split(' ').map(n => n[0]).join('')}
                                          </span>
                                        </div>
                                      ) : (
                                        <img
                                          src={matchedDoc.avatar}
                                          alt={matchedDoc.name}
                                          onError={() => setBrokenImages(prev => ({ ...prev, [matchedDoc.id]: true }))}
                                          className="h-10 w-10 rounded-xl object-cover border border-indigo-200 shrink-0"
                                        />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <span className="text-base font-bold text-neutral-900 block truncate">{matchedDoc.name}</span>
                                        <span className="text-base text-indigo-600 block font-semibold truncate">{matchedDoc.specialty}</span>
                                        <span className="inline-flex items-center gap-1 text-sm text-neutral-500 font-mono mt-0.5">
                                          <Smile className="h-3 w-3 text-emerald-500" />
                                          {matchedDoc.rating} Rating ({matchedDoc.experience} exp)
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Date & Time Pickers */}
                                  <div className="space-y-4">
                                    <div>
                                      <span className="text-sm uppercase font-bold text-neutral-400 block mb-2">{copy.booking.selectDate}</span>
                                      {(() => {
                                        const datesList = (analysisResult && analysisResult.available_slots && analysisResult.available_slots.length > 0)
                                          ? Array.from(new Set<string>(analysisResult.available_slots.map((s: any) => s.appointment_date)))
                                          : getAvailableDatesForDoctor(matchedDoc.availableDays);

                                        return (
                                          <div className="space-y-2">
                                            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-neutral-200 scrollbar-track-transparent">
                                              {datesList.map((dateStr) => {
                                                const isSelected = bookingDate === dateStr;
                                                const dateObj = new Date(dateStr + 'T12:00:00');
                                                const dayName = dateObj.toLocaleDateString(lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-US', { weekday: 'short' });
                                                const dayNum = dateObj.getDate();
                                                const monthName = dateObj.toLocaleDateString(lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-US', { month: 'short' });

                                                return (
                                                  <button
                                                    key={dateStr}
                                                    type="button"
                                                    onClick={() => {
                                                      setBookingDate(dateStr);
                                                      if (analysisResult && analysisResult.available_slots && analysisResult.available_slots.length > 0) {
                                                        const slotsForDate = analysisResult.available_slots.filter((s: any) => {
                                                          if (s.appointment_date !== dateStr) return false;
                                                          const isBooked = appointments.some(app =>
                                                            app.doctorName === matchedDoc.name &&
                                                            app.date === dateStr &&
                                                            normalizeTime(app.time) === normalizeTime(s.appointment_time) &&
                                                            app.status !== 'Cancelled'
                                                          );
                                                          return !isBooked;
                                                        });
                                                        if (slotsForDate.length > 0) {
                                                          setSelectedSlot(slotsForDate[0].appointment_time);
                                                        }
                                                      }
                                                    }}
                                                    className={`flex flex-col items-center justify-center p-3 rounded-xl border min-w-[5rem] transition-all cursor-pointer ${isSelected
                                                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/20'
                                                      : 'bg-white border-neutral-200 text-neutral-700 hover:border-indigo-300 hover:bg-indigo-50/20'
                                                      }`}
                                                  >
                                                    <span className={`text-[10px] font-bold uppercase tracking-wider ${isSelected ? 'text-indigo-100' : 'text-neutral-400'}`}>
                                                      {dayName}
                                                    </span>
                                                    <span className="text-xl font-black mt-1 leading-none">
                                                      {dayNum}
                                                    </span>
                                                    <span className={`text-[10px] font-bold mt-1 uppercase ${isSelected ? 'text-indigo-200' : 'text-neutral-500'}`}>
                                                      {monthName}
                                                    </span>
                                                  </button>
                                                );
                                              })}
                                            </div>

                                            <div className="flex items-center gap-2 text-sm text-neutral-500 mt-2">
                                              <span>Or choose a specific custom date:</span>
                                              <input
                                                type="date"
                                                value={bookingDate}
                                                onChange={(e) => setBookingDate(e.target.value)}
                                                min={new Date().toISOString().split('T')[0]}
                                                className="bg-white border border-neutral-200 rounded-lg px-2.5 py-1 text-neutral-800 outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm cursor-pointer"
                                              />
                                            </div>
                                          </div>
                                        );
                                      })()}
                                      {(() => {
                                        if (!bookingDate) return null;
                                        const selectedDayName = getDayName(bookingDate);
                                        const isAvailable = !matchedDoc.availableDays ||
                                          matchedDoc.availableDays.length === 0 ||
                                          matchedDoc.availableDays.includes(selectedDayName);
                                        if (!isAvailable) {
                                          return (
                                            <p className="text-xs text-rose-500 font-bold mt-1">
                                              Doctor is not available on this day. Available days: {matchedDoc.availableDays?.join(', ')}
                                            </p>
                                          );
                                        }
                                        return null;
                                      })()}
                                    </div>

                                    <div>
                                      <span className="text-sm uppercase font-bold text-neutral-400 block mb-1">{copy.booking.selectSlot}</span>
                                      {analysisResult && analysisResult.available_slots && analysisResult.available_slots.length > 0 ? (
                                        (() => {
                                          const slotsForDate = analysisResult.available_slots.filter((s: any) => {
                                            if (s.appointment_date !== bookingDate) return false;
                                            const isBooked = appointments.some(app =>
                                              app.doctorName === matchedDoc.name &&
                                              app.date === bookingDate &&
                                              normalizeTime(app.time) === normalizeTime(s.appointment_time) &&
                                              app.status !== 'Cancelled'
                                            );
                                            return !isBooked;
                                          });
                                          return slotsForDate.length === 0 ? (
                                            <select
                                              disabled
                                              className="w-full bg-neutral-100 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-base text-rose-500 font-bold"
                                            >
                                              <option>No slots available</option>
                                            </select>
                                          ) : (
                                            <select
                                              value={selectedSlot}
                                              onChange={(e) => setSelectedSlot(e.target.value)}
                                              className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-base text-neutral-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                                            >
                                              {slotsForDate.map((s: any) => (
                                                <option key={s.appointment_time} value={s.appointment_time}>
                                                  {(() => {
                                                    const [hoursStr, minutesStr] = s.appointment_time.split(':');
                                                    let hours = parseInt(hoursStr, 10);
                                                    const minutes = minutesStr ? parseInt(minutesStr, 10) : 0;
                                                    const modifier = hours >= 12 ? 'PM' : 'AM';
                                                    if (hours > 12) hours -= 12;
                                                    if (hours === 0) hours = 12;
                                                    const pad = (num: number) => String(num).padStart(2, '0');
                                                    return `${pad(hours)}:${pad(minutes)} ${modifier}`;
                                                  })()}
                                                </option>
                                              ))}
                                            </select>
                                          );
                                        })()
                                      ) : (
                                        (() => {
                                          const availableSlots = matchedDoc.availability.filter(slot => {
                                            const isBooked = appointments.some(app =>
                                              app.doctorName === matchedDoc.name &&
                                              app.date === bookingDate &&
                                              normalizeTime(app.time) === normalizeTime(slot) &&
                                              app.status !== 'Cancelled'
                                            );
                                            return !isBooked;
                                          });
                                          return availableSlots.length === 0 ? (
                                            <select
                                              disabled
                                              className="w-full bg-neutral-100 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-base text-rose-500 font-bold"
                                            >
                                              <option>No slots available</option>
                                            </select>
                                          ) : (
                                            <select
                                              value={selectedSlot}
                                              onChange={(e) => setSelectedSlot(e.target.value)}
                                              className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-2.5 py-1.5 text-base text-neutral-850 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                                            >
                                              {availableSlots.map(s => (
                                                <option key={s} value={s}>{s}</option>
                                              ))}
                                            </select>
                                          );
                                        })()
                                      )}
                                    </div>
                                  </div>

                                  {/* Document Upload Field */}
                                  <div className="space-y-1.5 text-left">
                                    <span className="text-sm uppercase font-bold text-neutral-400 block mb-1">
                                      Upload Clinical Report / Labs (Optional)
                                    </span>
                                    <div className="relative">
                                      <label className="flex items-center justify-center gap-2 p-3.5 rounded-2xl border border-dashed border-indigo-200 bg-white hover:bg-indigo-50/20 cursor-pointer transition-all shadow-sm">
                                        <input
                                          type="file"
                                          onChange={(e) => {
                                            if (e.target.files && e.target.files[0]) {
                                              setUploadedFile(e.target.files[0]);
                                              setFileName(e.target.files[0].name);
                                              toast.success(copy.toasts.fileUploaded(e.target.files[0].name));
                                            }
                                          }}
                                          className="hidden"
                                        />
                                        <div className="flex items-center gap-2">
                                          <div className="h-6 w-6 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-200">
                                            <svg
                                              xmlns="http://www.w3.org/2000/svg"
                                              fill="none"
                                              viewBox="0 0 24 24"
                                              strokeWidth="2.5"
                                              stroke="currentColor"
                                              className="h-3.5 w-3.5 text-indigo-600"
                                            >
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
                                            </svg>
                                          </div>
                                          <span className="text-base font-bold text-neutral-700">
                                            {fileName ? fileName : copy.booking.uploadLabel}
                                          </span>
                                        </div>
                                      </label>
                                      {fileName && (
                                        <button
                                          onClick={() => {
                                            setUploadedFile(null);
                                            setFileName('');
                                          }}
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-rose-500 rounded-full hover:bg-neutral-100 shrink-0"
                                          type="button"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Health insights list */}
                                  <div className="p-3.5 rounded-2xl bg-white border border-neutral-200/85 space-y-2 shadow-sm">
                                    <span className="text-sm uppercase text-indigo-600 font-bold block tracking-wider">
                                      {copy.booking.insightsTitle}
                                    </span>
                                    <ul className="space-y-1.5">
                                      {analysisResult.insights.map((ins: any, idx: number) => (
                                        <li key={idx} className="text-base text-neutral-600 leading-relaxed flex items-start gap-1.5">
                                          <ChevronRight className="h-3 w-3 text-indigo-500 shrink-0 mt-0.5" />
                                          {ins}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div className="flex gap-2">
                                    <Button
                                      onClick={() => handleBookAppointment(matchedDoc, bookingDate, selectedSlot, symptomsInput, analysisResult.urgency)}
                                      disabled={
                                        isBooking ||
                                        !bookingDate ||
                                        !selectedSlot ||
                                        (matchedDoc &&
                                          matchedDoc.availableDays &&
                                          matchedDoc.availableDays.length > 0 &&
                                          !matchedDoc.availableDays.includes(getDayName(bookingDate)))
                                      }
                                      className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base cursor-pointer disabled:opacity-50 flex items-center justify-center"
                                    >
                                      {isBooking ? (
                                        <>
                                          <RefreshCw size={16} className="animate-spin text-white mr-2" />
                                          {lang === 'hi' ? 'बुकिंग हो रही है...' : lang === 'mr' ? 'बुकिंग होत आहे...' : 'Booking...'}
                                        </>
                                      ) : (
                                        copy.booking.lockAppointment
                                      )}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      onClick={() => setAnalysisResult(null)}
                                      className="py-3 px-4 rounded-xl border border-neutral-200 text-neutral-555 hover:bg-neutral-50 text-base cursor-pointer"
                                    >
                                      {copy.booking.reset}
                                    </Button>
                                  </div>
                                </div>
                              );
                            })()}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </article>
              </motion.div>
            )}
          </AnimatePresence>

        </section>

        {/* --- EMERGENCY CONTACTS --- */}
        <section className="text-left">
          <div className="rounded-2xl border border-neutral-200/60 bg-white/80 backdrop-blur-sm p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-rose-50 border border-rose-200/60 flex items-center justify-center">
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                </div>
                {copy.emergency.title}
              </h3>
              <span className="text-[10px] font-bold py-0.5 px-2 rounded-full bg-rose-50 text-rose-500 border border-rose-200/60">{copy.emergency.sosBadge}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { name: 'NexaCare Emergency Desk', role: copy.emergency.roleEmergency, phone: '1800-NEXA-911', type: 'emergency' },
                { name: 'Dr. Alexander Ross', role: copy.emergency.roleCardiologist, phone: '+91 98765 43210', type: 'doctor' },
                { name: 'Priya Sharma (Family)', role: copy.emergency.roleGuardian, phone: '+91 87654 32109', type: 'family' },
              ].map((c, i) => (
                <div key={i} className="p-3 rounded-xl border border-neutral-200/60 bg-neutral-50/50 flex items-center justify-between gap-3 hover:border-neutral-300/60 transition-colors">
                  <div className="flex items-center gap-2.5">
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 text-sm ${c.type === 'emergency' ? 'bg-rose-50 border border-rose-200/60' : c.type === 'doctor' ? 'bg-indigo-50 border border-indigo-200/60' : 'bg-emerald-50 border border-emerald-200/60'}`}>
                      {c.type === 'emergency' ? '🚨' : c.type === 'doctor' ? '👨‍⚕️' : '👨‍👩‍👧'}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-neutral-900 block">{c.name}</span>
                      <span className="text-[11px] text-neutral-500 block">{c.role}</span>
                    </div>
                  </div>
                  <a href={`tel:${c.phone}`} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold transition-all shrink-0 shadow-sm">
                    <Phone className="h-3 w-3" />
                    {copy.emergency.call}
                  </a>
                </div>
              ))}
            </div>
            <div className="p-2.5 rounded-xl bg-rose-50/80 border border-rose-200/50 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <p className="text-xs text-rose-600 font-semibold">{copy.emergency.sosHint}</p>
            </div>
          </div>
        </section>


        {/* --- WHY PATIENTS TRUST NEXACARE 360 --- */}
        <section className="text-left">
          <div className="rounded-2xl border border-neutral-200/60 bg-white/80 backdrop-blur-sm p-5 md:p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-indigo-50 border border-indigo-200/60 flex items-center justify-center">
                  <ShieldAlert className="h-3.5 w-3.5 text-indigo-500" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">Why Patients Trust NexaCare 360</h3>
                  <p className="text-[11px] text-neutral-500 font-medium">Clinical Excellence & Trust</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  icon: <Sparkles className="h-4 w-4" />,
                  title: 'AI-Powered Triage Accuracy',
                  stat: '94%',
                  desc: 'Symptom-to-specialist mapping powered by clinical AI models',
                  color: 'indigo',
                },
                {
                  icon: <UserCheck className="h-4 w-4" />,
                  title: 'Board-Certified Specialists',
                  stat: '120+',
                  desc: 'Verified doctors across 25+ medical specialties',
                  color: 'emerald',
                },
                {
                  icon: <CheckCircle className="h-4 w-4" />,
                  title: 'Instant Appointment Confirmation',
                  stat: '< 30s',
                  desc: 'Real-time slot locking with zero wait time',
                  color: 'cyan',
                },
                {
                  icon: <Bell className="h-4 w-4" />,
                  title: 'Multi-channel Reminders',
                  stat: '3x',
                  desc: 'WhatsApp, SMS, and Voice Call reminder channels',
                  color: 'amber',
                },
                {
                  icon: <ShieldAlert className="h-4 w-4" />,
                  title: 'End-to-End Data Privacy',
                  stat: '100%',
                  desc: 'HIPAA-compliant encrypted patient data protection',
                  color: 'rose',
                },
                {
                  icon: <Phone className="h-4 w-4" />,
                  title: '24/7 Emergency Desk Access',
                  stat: '24/7',
                  desc: 'Round-the-clock emergency helpline and AI SOS triage',
                  color: 'violet',
                },
              ].map((item, i) => {
                const colorMap: Record<string, { bg: string; border: string; icon: string; stat: string }> = {
                  indigo: { bg: 'bg-indigo-50/60', border: 'border-indigo-100/60', icon: 'text-indigo-600', stat: 'text-indigo-600' },
                  emerald: { bg: 'bg-emerald-50/60', border: 'border-emerald-100/60', icon: 'text-emerald-600', stat: 'text-emerald-600' },
                  cyan: { bg: 'bg-cyan-50/60', border: 'border-cyan-100/60', icon: 'text-cyan-600', stat: 'text-cyan-600' },
                  amber: { bg: 'bg-amber-50/60', border: 'border-amber-100/60', icon: 'text-amber-600', stat: 'text-amber-600' },
                  rose: { bg: 'bg-rose-50/60', border: 'border-rose-100/60', icon: 'text-rose-600', stat: 'text-rose-600' },
                  violet: { bg: 'bg-violet-50/60', border: 'border-violet-100/60', icon: 'text-violet-600', stat: 'text-violet-600' },
                };
                const c = colorMap[item.color];
                return (
                  <div key={i} className={`p-4 rounded-xl border ${c.bg} ${c.border} space-y-2 hover:shadow-sm transition-all`}>
                    <div className="flex items-center justify-between">
                      <div className={`h-8 w-8 rounded-lg ${c.bg} border ${c.border} flex items-center justify-center ${c.icon}`}>
                        {item.icon}
                      </div>
                      <span className={`text-lg font-black ${c.stat} font-mono`}>{item.stat}</span>
                    </div>
                    <h4 className="text-xs font-bold text-neutral-900 leading-snug">{item.title}</h4>
                    <p className="text-[11px] text-neutral-500 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* --- HOSPITAL LOCATION & CONTACT WITH INTERACTIVE MAP --- */}
        <section className="text-left">
          <div className="rounded-2xl border border-neutral-200/60 bg-white/80 backdrop-blur-sm p-5 md:p-6 shadow-sm space-y-5 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-indigo-500/[0.02] rounded-full blur-[80px] pointer-events-none" />

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-neutral-100 pb-3 gap-3 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-indigo-50 border border-indigo-200/60 flex items-center justify-center">
                  <Map className="h-3.5 w-3.5 text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                    {LOCAL_ADDRESS_TEXTS[lang].sectionTitle}
                  </h3>
                  <p className="text-[11px] text-neutral-500 font-medium">
                    {LOCAL_ADDRESS_TEXTS[lang].sectionSubtitle}
                  </p>
                </div>
              </div>
              <span className="self-start sm:self-auto text-[10px] font-bold py-1 px-2.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center gap-1.5 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {LOCAL_ADDRESS_TEXTS[lang].hoursValue}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 relative z-10">
              <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="space-y-0.5">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100/60">
                      <Sparkles className="h-2.5 w-2.5" />
                      {LOCAL_ADDRESS_TEXTS[lang].badgeHQ}
                    </div>
                    <h4 className="text-base font-black text-neutral-900 leading-tight">
                      {LOCAL_ADDRESS_TEXTS[lang].hospitalName}
                    </h4>
                  </div>

                  <div className="space-y-3">
                    <div className="flex gap-2.5 items-start group">
                      <div className="h-8 w-8 rounded-lg bg-neutral-50 border border-neutral-200/60 flex items-center justify-center text-neutral-500 group-hover:text-indigo-600 group-hover:border-indigo-200/60 transition-all shrink-0">
                        <MapPin className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-widest">
                          {LOCAL_ADDRESS_TEXTS[lang].addressLabel}
                        </span>
                        <p className="text-xs font-bold text-neutral-800 leading-relaxed">
                          {LOCAL_ADDRESS_TEXTS[lang].addressValue}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start group">
                      <div className="h-8 w-8 rounded-lg bg-neutral-50 border border-neutral-200/60 flex items-center justify-center text-neutral-500 group-hover:text-indigo-600 group-hover:border-indigo-200/60 transition-all shrink-0">
                        <PhoneCall className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-widest">
                          {LOCAL_ADDRESS_TEXTS[lang].phoneLabel}
                        </span>
                        <a href={`tel:${LOCAL_ADDRESS_TEXTS[lang].phoneValue}`} className="text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:underline block leading-relaxed">
                          {LOCAL_ADDRESS_TEXTS[lang].phoneValue}
                        </a>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start group">
                      <div className="h-8 w-8 rounded-lg bg-rose-50 border border-rose-100/60 flex items-center justify-center text-rose-500 shrink-0">
                        <Phone className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-rose-400 block tracking-widest">
                          {LOCAL_ADDRESS_TEXTS[lang].emergencyLabel}
                        </span>
                        <a href="tel:1800911000" className="text-xs font-black text-rose-600 hover:text-rose-700 hover:underline block leading-relaxed">
                          {LOCAL_ADDRESS_TEXTS[lang].emergencyValue}
                        </a>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start group">
                      <div className="h-8 w-8 rounded-lg bg-neutral-50 border border-neutral-200/60 flex items-center justify-center text-neutral-500 group-hover:text-indigo-600 group-hover:border-indigo-200/60 transition-all shrink-0">
                        <Mail className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-widest">
                          {LOCAL_ADDRESS_TEXTS[lang].emailLabel}
                        </span>
                        <a href={`mailto:${LOCAL_ADDRESS_TEXTS[lang].emailValue}`} className="text-xs font-bold text-neutral-700 hover:text-indigo-600 transition-colors block leading-relaxed">
                          {LOCAL_ADDRESS_TEXTS[lang].emailValue}
                        </a>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start group">
                      <div className="h-8 w-8 rounded-lg bg-neutral-50 border border-neutral-200/60 flex items-center justify-center text-neutral-500 group-hover:text-indigo-600 group-hover:border-indigo-200/60 transition-all shrink-0">
                        <Clock className="h-3.5 w-3.5" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[10px] uppercase font-bold text-neutral-400 block tracking-widest">
                          {LOCAL_ADDRESS_TEXTS[lang].hoursLabel}
                        </span>
                        <p className="text-xs font-semibold text-neutral-600 leading-relaxed">
                          {LOCAL_ADDRESS_TEXTS[lang].opdHoursValue}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <a
                    href="https://maps.google.com/?q=NexaCare+360+Multi-Specialty+Hospital+Dwarka+New+Delhi"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold transition-all shadow-sm"
                  >
                    <Navigation className="h-3.5 w-3.5 shrink-0" />
                    {LOCAL_ADDRESS_TEXTS[lang].btnDirections}
                  </a>
                  <a
                    href={`tel:${LOCAL_ADDRESS_TEXTS[lang].phoneValue}`}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-neutral-200/80 hover:border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold transition-all"
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                    {LOCAL_ADDRESS_TEXTS[lang].btnCallNow}
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-end">
                <div className="relative rounded-2xl overflow-hidden border border-neutral-200/60 bg-neutral-100 shadow-md h-full min-h-[280px] group">
                  <div className="absolute bottom-2.5 left-2.5 z-10 bg-neutral-900/70 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] text-white font-medium pointer-events-none flex items-center gap-1.5 shadow-md">
                    <Navigation className="h-3 w-3 text-indigo-400 animate-pulse" />
                    {LOCAL_ADDRESS_TEXTS[lang].mapInteractionHint}
                  </div>
                  <iframe
                    title="NexaCare Hospital Location Map"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d14013.918919696956!2d77.03928169999999!3d28.585353599999997!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390d1ad761a29cdb%3A0xc6226e6ef3e3e002!2sSector%2012%20Dwarka%2C%20Dwarka%2C%20New%20Delhi%2C%20Delhi!5e0!3m2!1sen!2sin!4v1716000000000!5m2!1sen!2sin"
                    className="w-full h-full border-0 grayscale hover:grayscale-0 transition-all duration-700"
                    allowFullScreen={true}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- RESCHEDULE TIMING MODAL --- */}
        <AnimatePresence>
          {reschedulingAppointment && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="w-full max-w-sm rounded-3xl border border-neutral-202 bg-white p-6 shadow-2xl space-y-4 text-left"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <h4 className="text-base font-extrabold text-neutral-900 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-indigo-500" />
                    {copy.rescheduleModal.title}
                  </h4>
                  <button onClick={() => setReschedulingAppointment(null)} className="text-neutral-400 hover:text-neutral-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-base uppercase font-bold text-neutral-500 block mb-1">{copy.rescheduleModal.newDate}</label>
                    <input
                      type="date"
                      value={newRescheduleDate}
                      onChange={(e) => setNewRescheduleDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-base text-neutral-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-base uppercase font-bold text-neutral-500 block mb-1">{copy.rescheduleModal.selectSlot}</label>
                    <select
                      value={newRescheduleSlot}
                      onChange={(e) => setNewRescheduleSlot(e.target.value)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-base text-neutral-800 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                    >
                      <option value="09:00 AM">09:00 AM</option>
                      <option value="10:00 AM">10:00 AM</option>
                      <option value="11:30 AM">11:30 AM</option>
                      <option value="01:30 PM">01:30 PM</option>
                      <option value="03:00 PM">03:00 PM</option>
                      <option value="05:00 PM">05:00 PM</option>
                    </select>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      onClick={handleSaveReschedule}
                      className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-base cursor-pointer"
                    >
                      {copy.rescheduleModal.save}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setReschedulingAppointment(null)}
                      className="py-2.5 px-4 rounded-xl border border-neutral-200 text-neutral-500 hover:bg-neutral-50 text-base cursor-pointer"
                    >
                      {copy.rescheduleModal.cancel}
                    </Button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </ResponsiveLayout>

      {/* --- FLOATING CHAT WIDGET & PANEL --- */}
      <div ref={chatbotRef} className="fixed bottom-5 right-5 z-40 flex flex-col items-end space-y-3">

        {/* Floating Chat Panel */}
        <AnimatePresence>
          {showChatbot && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 30 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-[320px] md:w-[350px] h-[460px] rounded-2xl border border-neutral-200/60 bg-white/95 backdrop-blur-xl shadow-2xl shadow-neutral-900/10 flex flex-col justify-between overflow-hidden text-left"
            >
              {/* Chatbot Header */}
              <div className="bg-gradient-to-r from-neutral-900 to-neutral-800 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center relative">
                    <Sparkles className="h-4 w-4 text-white" />
                    <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-400 border border-neutral-800" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1">
                      {copy.chat.botTitle}
                    </h4>
                    <span className="text-[10px] text-neutral-400 block font-medium">{copy.chat.botSubtitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <LanguageDropdown lang={lang} onChange={changeLang} variant="dark" />
                  <button onClick={() => setShowChatbot(false)} className="h-7 w-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-neutral-300 hover:text-white transition-colors">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Chat logs */}
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-neutral-50/50">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'} text-left`}>
                    <div className={`px-3 py-2 rounded-2xl max-w-[82%] text-xs leading-relaxed ${msg.sender === 'bot'
                      ? 'bg-white border border-neutral-200/60 text-neutral-700 shadow-sm'
                      : 'bg-neutral-900 text-white font-medium'
                      }`}>
                      {msg.text}
                      <span className="text-[9px] text-neutral-400 block text-right mt-1 font-mono">{msg.timestamp}</span>
                    </div>
                  </div>
                ))}

                {isChatbotTyping && (
                  <div className="flex justify-start">
                    <div className="px-3 py-2 bg-white border border-neutral-200/60 rounded-2xl flex items-center gap-1 shadow-sm">
                      <span className="h-1.5 w-1.5 rounded-full bg-neutral-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-neutral-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-neutral-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Quick Preset Queries */}
              <div className="px-3 py-1.5 border-t border-neutral-100 bg-white flex gap-1.5 overflow-x-auto whitespace-nowrap scrollbar-none">
                {copy.chat.suggestions.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => handleChatbotSend(reply)}
                    className="inline-block px-2.5 py-1 rounded-lg border border-neutral-200/60 hover:border-indigo-300 bg-neutral-50 hover:bg-indigo-50 text-[10px] font-semibold text-neutral-600 hover:text-indigo-600 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Input text box */}
              <div className="p-2.5 border-t border-neutral-100 bg-white flex gap-2">
                <input
                  type="text"
                  placeholder={copy.chat.inputPlaceholder}
                  value={chatbotInput}
                  onChange={(e) => setChatbotInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleChatbotSend('');
                  }}
                  className="flex-1 bg-neutral-50 border border-neutral-200/60 rounded-xl px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/10 transition-all"
                />

                <button
                  onClick={() => handleChatbotSend('')}
                  className="h-8 w-8 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Bubble Button */}
        <motion.button
          onClick={() => setShowChatbot(prev => !prev)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="h-12 w-12 rounded-full bg-neutral-900 hover:bg-neutral-800 p-0.5 flex items-center justify-center shadow-xl shadow-neutral-900/20 relative cursor-pointer transition-colors"
        >
          <div className="h-full w-full rounded-full bg-white flex items-center justify-center relative">
            {showChatbot ? (
              <X className="h-5 w-5 !text-neutral-900 transition-transform duration-200" />
            ) : (
              <MessageSquare className="h-5 w-5 !text-neutral-900" />
            )}
            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white" />
          </div>
        </motion.button>
      </div>

      {/* --- SUBTLE FOOTER --- */}
      <footer className="relative z-10 border-t border-neutral-200/60 bg-white/60 backdrop-blur-sm mt-6">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-neutral-400">
          <span>&copy; {new Date().getFullYear()} NexaCare 360. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <a href="#" className="hover:text-neutral-600 transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-neutral-600 transition-colors">Terms of Service</a>
            <span className="text-neutral-300">|</span>
            <span>AI-powered healthcare assistance</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
