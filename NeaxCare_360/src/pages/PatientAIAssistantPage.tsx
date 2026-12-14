import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Phone,
  MessageSquare,
  CheckCircle,
  Calendar,
  Activity,
  Clock,
  Send,
  Mic,
  ArrowRight,
  ArrowUp,
  ShieldAlert,
  ShieldCheck,
  Check,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Languages,
  Bell,
  Stethoscope,
  X,
  PhoneCall,
  MapPin,
  Mail,
  Map,
  Navigation,
  LogIn,
  Star,
  Upload,
  FileText,
  Building2,
  Search,
  Globe,
  Hospital,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PatientDoctor } from '@/data/patientDoctors';
import type { SymptomMapping } from '@/data/patientSymptoms';
import type { PatientAppointment } from '@/data/patientAppointments';
import type { ChatMessage } from '@/data/patientMessages';
import {
  getPatientAIAssistantTranslations,
  type PortalLang,
} from '@/locales/patient-ai-assistant';
import type { Department } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { useRegisterScrollLockRoot } from '@/hooks/useRegisterScrollLockRoot';
import { showApiError } from '@/utils/showApiError';


const PORTAL_LANG_KEY = 'nexacare_patient_portal_lang';
const PORTAL_HOSPITAL_KEY = 'nexacare_public_hospital_id';
const PORTAL_FONT_FAMILY = "'Inter', 'Noto Sans Devanagari', system-ui, sans-serif";
const PORTAL_FONT_LINK_ID = 'patient-portal-google-fonts';

interface PublicHospitalItem {
  id: number;
  name: string;
  tagline?: string;
  description?: string;
  accreditation?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  emergency_phone?: string;
  email?: string;
  website?: string;
  timings?: string;
  latitude?: number | null;
  longitude?: number | null;
  map_url?: string;
  logo_url?: string;
  beds_count?: number | null;
  is_active?: boolean;
  departments: Department[];
}

type PortalAppointment = Omit<PatientAppointment, 'avatar' | 'aiRecommendations'> & {
  hospitalId?: number;
  hospitalName?: string;
  bookingSource?: 'quick' | 'advanced';
  avatar?: string;
  aiRecommendations?: string[];
};

type PortalDoctor = Omit<
  PatientDoctor,
  'experience' | 'rating' | 'patientsServed' | 'avatar' | 'email' | 'phone' | 'aiRecommendation'
> & {
  hospitalId?: number;
  hospitalName?: string;
  qualification?: string;
  consultationFee?: number | string;
  experience?: string;
  rating?: number | null;
  patientsServed?: number | null;
  aiRecommendation?: string;
  avatar?: string;
  email?: string;
  phone?: string;
};

type SpeechRecognitionAlternativeLike = {
  transcript: string;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getPublicApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (configured && String(configured).trim()) {
    return String(configured).trim().replace(/\/+$/, '');
  }
  return 'https://api-testing.nexacare360.com/api/v1';
}

function asCleanText(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  return trimmed && trimmed.toLowerCase() !== 'null' && trimmed.toLowerCase() !== 'undefined' ? trimmed : '';
}

function asOptionalNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Number(val.trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeHospitalDepartments(rawDepts: unknown): Department[] {
  if (!Array.isArray(rawDepts)) return [];
  const seen: Record<number, Department> = {};
  rawDepts.forEach((d: any) => {
    const id = Number(d?.department_id ?? d?.id ?? 0);
    const name = asCleanText(d?.department_name ?? d?.name ?? d?.title);
    if (id > 0 && name && !seen[id]) {
      seen[id] = { department_id: id, department_name: name } as Department;
    }
  });
  return Object.values(seen);
}

function normalizeHospitalRecord(raw: any): PublicHospitalItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = Number(raw.hospital_id ?? raw.id ?? 0);
  if (!Number.isFinite(id) || id <= 0) return null;

  const name =
    asCleanText(raw.hospital_name) ||
    asCleanText(raw.name) ||
    asCleanText(raw.facility_name) ||
    asCleanText(raw.title) ||
    `Hospital #${id}`;

  const locationObj = raw.location && typeof raw.location === 'object' ? raw.location : null;
  const latitude = asOptionalNumber(raw.latitude ?? raw.lat ?? locationObj?.latitude ?? locationObj?.lat);
  const longitude = asOptionalNumber(raw.longitude ?? raw.lng ?? raw.lon ?? locationObj?.longitude ?? locationObj?.lng);

  const rawLogo = asCleanText(raw.logo_url ?? raw.logo ?? raw.logo_path);
  const logo_url = rawLogo && /^(https?:\/\/|\/|data:image\/)/i.test(rawLogo) ? rawLogo : undefined;

  return {
    id,
    name,
    tagline: asCleanText(raw.tagline ?? raw.subtitle) || undefined,
    description: asCleanText(raw.description ?? raw.about) || undefined,
    accreditation:
      asCleanText(raw.accreditation ?? raw.hospital_type) ||
      (raw.is_nabh_accredited === true ? 'NABH Accredited' : undefined),
    address: asCleanText(raw.address ?? raw.full_address ?? raw.location_address) || undefined,
    city: asCleanText(raw.city) || undefined,
    state: asCleanText(raw.state) || undefined,
    pincode: asCleanText(raw.pincode ?? raw.postal_code ?? raw.zip_code) || undefined,
    phone: asCleanText(raw.phone ?? raw.contact_number ?? raw.mobile_number ?? raw.helpline_phone) || undefined,
    emergency_phone:
      asCleanText(raw.emergency_phone ?? raw.emergency_contact ?? raw.emergency_number ?? raw.emergency_helpline) ||
      undefined,
    email: asCleanText(raw.email ?? raw.contact_email) || undefined,
    website: asCleanText(raw.website ?? raw.website_url) || undefined,
    timings: asCleanText(raw.timings ?? raw.opd_timings ?? raw.working_hours) || undefined,
    latitude,
    longitude,
    map_url: asCleanText(raw.map_embed_url ?? raw.map_url ?? raw.google_maps_url ?? raw.location_url) || undefined,
    logo_url,
    beds_count: asOptionalNumber(raw.beds_count ?? raw.total_beds),
    is_active: raw.is_active !== false && raw.active !== false && raw.status !== 'inactive',
    departments: normalizeHospitalDepartments(raw.departments),
  };
}

function extractHospitalListFromResponse(json: any): PublicHospitalItem[] {
  const candidates =
    (Array.isArray(json?.data) && json.data) ||
    (Array.isArray(json?.data?.items) && json.data.items) ||
    (Array.isArray(json?.data?.hospitals) && json.data.hospitals) ||
    (Array.isArray(json?.items) && json.items) ||
    (Array.isArray(json?.hospitals) && json.hospitals) ||
    (Array.isArray(json) && json) ||
    [];

  return candidates
    .map((item: any) => normalizeHospitalRecord(item))
    .filter((h: PublicHospitalItem | null): h is PublicHospitalItem => Boolean(h && h.is_active !== false));
}

function extractSingleHospitalFromResponse(json: any): PublicHospitalItem | null {
  const candidate =
    json?.data?.hospital ??
    (Array.isArray(json?.data) ? json.data[0] : json?.data) ??
    json?.hospital ??
    json;
  return normalizeHospitalRecord(candidate);
}

function formatHospitalAddress(hospital: PublicHospitalItem | null): string {
  if (!hospital) return '';
  const parts: string[] = [];
  const pushUnique = (part?: string) => {
    const clean = asCleanText(part);
    if (!clean) return;
    const joinedLower = parts.join(', ').toLowerCase();
    if (!joinedLower.includes(clean.toLowerCase())) {
      parts.push(clean);
    }
  };
  pushUnique(hospital.address);
  pushUnique(hospital.city);
  pushUnique(hospital.state);
  pushUnique(hospital.pincode);
  return parts.join(', ');
}

function buildHospitalMapLinks(
  hospital: PublicHospitalItem | null
): { embedUrl: string; directionsUrl: string } | null {
  if (!hospital) return null;

  if (hospital.latitude != null && hospital.longitude != null) {
    const coords = `${hospital.latitude},${hospital.longitude}`;
    return {
      embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(coords)}&z=15&output=embed`,
      directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`,
    };
  }

  const formattedAddr = formatHospitalAddress(hospital);
  const queryText = [hospital.name, formattedAddr].filter(Boolean).join(', ');
  const fallbackEmbed = queryText
    ? `https://maps.google.com/maps?q=${encodeURIComponent(queryText)}&t=&z=15&ie=UTF8&iwloc=&output=embed`
    : '';
  const fallbackDirections = queryText
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`
    : '';

  if (hospital.map_url) {
    const isEmbed = /output=embed|\/maps\/embed/i.test(hospital.map_url);
    return {
      embedUrl: isEmbed ? hospital.map_url : fallbackEmbed,
      directionsUrl: hospital.map_url,
    };
  }

  if (!fallbackEmbed) return null;

  return {
    embedUrl: fallbackEmbed,
    directionsUrl: fallbackDirections,
  };
}

function readInitialHospitalId(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = Number(params.get('hospital_id') || params.get('hospitalId') || '');
    if (Number.isFinite(fromQuery) && fromQuery > 0) return fromQuery;
    const fromStorage = Number(localStorage.getItem(PORTAL_HOSPITAL_KEY) || '');
    if (Number.isFinite(fromStorage) && fromStorage > 0) return fromStorage;
  } catch {
    // Ignore storage/URL errors
  }
  return null;
}

const LANGUAGE_OPTIONS: { value: PortalLang; label: string; sublabel: string }[] = [
  { value: 'en', label: 'English', sublabel: 'English' },
  { value: 'hi', label: 'हिंदी', sublabel: 'Hindi' },
  { value: 'mr', label: 'मराठी', sublabel: 'Marathi' },
];

const LOCATION_LABELS = {
  en: {
    sectionTitle: "Hospital Location & Contact",
    sectionSubtitle: "Live campus address, helpline numbers, and map directions",
    badgeCampus: "Hospital Campus",
    addressLabel: "Address",
    phoneLabel: "General Queries",
    emergencyLabel: "Emergency Helpline (24/7)",
    emailLabel: "Email Support",
    hoursLabel: "Operational Hours",
    btnDirections: "Get Directions",
    btnCallNow: "Call Desk",
    notListed: "Not listed in hospital profile",
    mapEmptyTitle: "Map coordinates unavailable",
    mapEmptyHint: "Address and coordinates are fetched automatically from the selected hospital record.",
  },
  hi: {
    sectionTitle: "अस्पताल का स्थान और संपर्क",
    sectionSubtitle: "चयनित अस्पताल का लाइव पता, हेल्पलाइन नंबर और मानचित्र दिशा-निर्देश",
    badgeCampus: "अस्पताल परिसर",
    addressLabel: "पता",
    phoneLabel: "सामान्य पूछताछ",
    emergencyLabel: "आपातकालीन हेल्पलाइन (24/7)",
    emailLabel: "ईमेल समर्थन",
    hoursLabel: "कार्यकारी घंटे",
    btnDirections: "दिशा-निर्देश",
    btnCallNow: "कॉल करें",
    notListed: "अस्पताल प्रोफ़ाइल में उपलब्ध नहीं",
    mapEmptyTitle: "मानचित्र स्थान उपलब्ध नहीं है",
    mapEmptyHint: "पता और मानचित्र चयनित अस्पताल डेटा से अपने आप लोड होते हैं।",
  },
  mr: {
    sectionTitle: "रुग्णालय स्थान आणि संपर्क",
    sectionSubtitle: "निवडलेल्या रुग्णालयाचा थेट पत्ता, हेल्पलाइन क्रमांक आणि नकाशा दिशा-निर्देश",
    badgeCampus: "रुग्णालय परिसर",
    addressLabel: "पत्ता",
    phoneLabel: "सामान्य चौकशी",
    emergencyLabel: "आणीबाणी हेल्पलाइन (24/7)",
    emailLabel: "ईमेल समर्थन",
    hoursLabel: "कामाची वेळ",
    btnDirections: "दिशा-निर्देश",
    btnCallNow: "कॉल करा",
    notListed: "रुग्णालय माहितीमध्ये उपलब्ध नाही",
    mapEmptyTitle: "नकाशा माहिती उपलब्ध नाही",
    mapEmptyHint: "निवडलेल्या रुग्णालयाच्या नोंदीतून पत्ता व नकाशा थेट लोड होतात.",
  }
} as const;

function readStoredLang(): PortalLang {
  const saved = localStorage.getItem(PORTAL_LANG_KEY);
  return saved === 'hi' || saved === 'mr' ? saved : 'en';
}

const SYMPTOM_TYPE_TO_DEPARTMENT: Record<string, string> = {
  cardiology: 'Cardiology',
  general: 'General Medicine',
  other: 'General Medicine',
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

  const exactMatch = departments.find((d) => normalizeDeptName(d.department_name) === target);
  if (exactMatch) return exactMatch.department_id;

  const partialMatch = departments.find((d) => {
    const candidate = normalizeDeptName(d.department_name);
    return candidate.includes(target) || target.includes(candidate);
  });
  if (partialMatch) return partialMatch.department_id;

  const aliasGroups: string[][] = [
    ['general medicine', 'general physician', 'general practice', 'internal medicine', 'medicine'],
    ['orthopedics', 'orthopaedics', 'orthopedic', 'ortho'],
    ['pediatrics', 'paediatrics', 'pediatric'],
    ['gynecology', 'gynaecology', 'obstetrics', 'obgyn'],
    ['ent', 'ear nose throat', 'otolaryngology'],
    ['ophthalmology', 'eye', 'optometry'],
    ['dentistry', 'dental'],
    ['emergency medicine', 'emergency', 'trauma'],
  ];

  const matchingGroup = aliasGroups.find((group) => group.some((alias) => target.includes(alias)));
  if (matchingGroup) {
    const aliasMatch = departments.find((d) => {
      const candidate = normalizeDeptName(d.department_name);
      return matchingGroup.some((alias) => candidate.includes(alias));
    });
    if (aliasMatch) return aliasMatch.department_id;
  }

  return null;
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

function toSymptomMapping(rule: SymptomRule | null): SymptomMapping | null {
  if (!rule) return null;
  return {
    keywords: rule.keywords,
    department: rule.department,
    specialty: rule.specialty,
    urgency: rule.urgency,
    confidenceScore: 0,
    explanation: `Symptoms mapped to ${rule.department}.`,
    suggestedDoctorId: '',
    alternativeDoctorId: '',
    slots: [],
    insights: []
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
    mapping: toSymptomMapping(rule),
    departmentName: rule.department,
  };
}

function getManualSymptomDepartmentResolution(symptomsText: string): { mapping: SymptomMapping | null; departmentName: string | null } {
  const matchedRule = matchRuleFromSymptoms(symptomsText);
  if (!matchedRule) {
    return { mapping: null, departmentName: null };
  }
  return {
    mapping: toSymptomMapping(matchedRule),
    departmentName: matchedRule.department,
  };
}

function getUpcomingDates(count = 7): string[] {
  const dates: string[] = [];
  const cursor = new Date();
  cursor.setDate(cursor.getDate() + 1);
  while (dates.length < count) {
    dates.push(cursor.toISOString().split('T')[0]);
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
  const hoursStr = match[1];
  const minutesStr = match[2];
  const modifier = match[4];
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

/** Returns upcoming dates (filtering by API-provided working days when present) */
function getAvailableDatesForDoctor(availableDays?: string[]): string[] {
  if (!availableDays || availableDays.length === 0) return getUpcomingDates(7);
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
        className={`flex items-center gap-2 rounded-xl border px-2.5 sm:px-3 py-1.5 sm:py-2 text-left shadow-xs transition-all min-w-0 sm:min-w-[8.75rem] cursor-pointer ${isLight
          ? 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40'
          : 'border-white/25 bg-white/15 text-white hover:bg-white/25'
          }`}
      >
        <Languages className={`h-4 w-4 shrink-0 ${isLight ? 'text-indigo-600' : 'text-white'}`} />
        <span className="flex-1 min-w-0">
          <span className={`block text-sm font-semibold leading-tight truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {selected.label}
          </span>
          <span className={`hidden sm:block text-xs leading-tight truncate ${isLight ? 'text-slate-500' : 'text-indigo-100'}`}>
            {selected.sublabel}
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''} ${isLight ? 'text-slate-500' : 'text-indigo-100'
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
            className="absolute right-0 top-[calc(100%+6px)] z-[60] min-w-[9.5rem] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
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
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors cursor-pointer ${isActive
                    ? 'bg-indigo-50 text-indigo-900'
                    : 'text-slate-800 hover:bg-slate-50'
                    }`}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-snug">{option.label}</span>
                    <span className="block text-xs leading-snug text-slate-500">
                      {option.sublabel}
                    </span>
                  </span>
                  {isActive && <Check className="h-4 w-4 shrink-0 text-indigo-600" />}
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
  const { toast } = useToast();

  // Session/browser booked appointments used to prevent double-booking slots
  const [appointments, setAppointments] = useState<PortalAppointment[]>(() => {
    const LEGACY_MOCK_IDS = new Set(['PAPT-801', 'PAPT-792', 'PAPT-765']);
    const localData = localStorage.getItem('nexacare_patient_appointments');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (item: PortalAppointment) => item && !LEGACY_MOCK_IDS.has(String(item.id || ''))
          );
        }
      } catch {
        return [];
      }
    }
    return [];
  });

  useEffect(() => {
    localStorage.setItem('nexacare_patient_appointments', JSON.stringify(appointments));
  }, [appointments]);

  // Symptom Checker State
  const [symptomsInput, setSymptomsInput] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientMobile, setPatientMobile] = useState('');
  const [mobileError, setMobileError] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [patientDob, setPatientDob] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const [analysisResult, setAnalysisResult] = useState<{
    urgency: 'Low' | 'Medium' | 'High' | 'Critical';
    confidenceScore: number | null;
    specialty: string;
    department: string;
    department_id: number | null;
    suggestedDoctorId: string;
    suggestedDoctorName: string;
    explanation: string;
    insights: string[];
    available_slots: Array<{ appointment_date: string; appointment_time: string }>;
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [bookingDate, setBookingDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [selectedReminderChannel, setSelectedReminderChannel] = useState<'SMS' | 'WhatsApp' | 'Voice Call'>('WhatsApp');
  const [selectedReminderSchedule, setSelectedReminderSchedule] = useState('24 hours before');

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

  // Scroll root for App.tsx flex-1 overflow-hidden layout + overlay scroll lock
  const pageScrollRef = useRef<HTMLDivElement>(null);
  useRegisterScrollLockRoot(pageScrollRef);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Enforce bright clinical light theme on this portal even if staff dashboard had dark mode enabled
  useEffect(() => {
    const root = document.documentElement;
    const wasDark = root.classList.contains('dark');
    root.classList.remove('dark');
    return () => {
      const savedTheme = localStorage.getItem('nexacare_theme');
      if (wasDark || savedTheme === 'dark') {
        root.classList.add('dark');
      }
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Fallback for broken avatar images
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // Multi-hospital selection & detail state
  const [hospitals, setHospitals] = useState<PublicHospitalItem[]>([]);
  const hospitalsRef = useRef<PublicHospitalItem[]>([]);
  const [hospitalsLoading, setHospitalsLoading] = useState(true);
  const [hospitalsError, setHospitalsError] = useState('');
  const [hospitalRefreshKey, setHospitalRefreshKey] = useState(0);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | null>(() => readInitialHospitalId());
  const [hospitalDetail, setHospitalDetail] = useState<PublicHospitalItem | null>(null);
  const [hospitalDetailLoading, setHospitalDetailLoading] = useState(false);
  const [hospitalDetailError, setHospitalDetailError] = useState('');
  const [hospitalSearch, setHospitalSearch] = useState('');
  const [hospitalDoctorsCount, setHospitalDoctorsCount] = useState(0);
  const [hospitalDoctorsPreview, setHospitalDoctorsPreview] = useState<
    Array<{ name: string; specialty: string; department: string }>
  >([]);

  // Booking mode toggle: quick booking vs advanced AI form
  const [bookingMode, setBookingMode] = useState<'quick' | 'advanced'>('quick');
  const [latestBookedAppointment, setLatestBookedAppointment] = useState<PortalAppointment | null>(null);

  // Simple Booking state (isolated from advanced AI flow)
  const [simpleSymptomType, setSimpleSymptomType] = useState('');
  const [simpleSymptomManual, setSimpleSymptomManual] = useState('');
  const [simpleSelectedDoctorId, setSimpleSelectedDoctorId] = useState('');
  const [simpleSelectedDoctor, setSimpleSelectedDoctor] = useState<PortalDoctor | null>(null);
  const [simpleBookingDate, setSimpleBookingDate] = useState('');
  const [simpleSelectedSlot, setSimpleSelectedSlot] = useState('');
  const [simpleRelatedDoctors, setSimpleRelatedDoctors] = useState<PortalDoctor[]>([]);
  const [simpleMapping, setSimpleMapping] = useState<SymptomMapping | null>(null);
  const [isBooking, setIsBooking] = useState(false);

  const [apiDoctors, setApiDoctors] = useState<PortalDoctor[]>([]);
  const [apiDepartments, setApiDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<number | null>(null);
  const [selectedDepartmentLabel, setSelectedDepartmentLabel] = useState('');
  const [departmentSelectionMode, setDepartmentSelectionMode] = useState<'auto' | 'manual'>('auto');
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const activeDoctors = apiDoctors;

  const simpleSymptomLabel = simpleSymptomManual.trim()
    ? simpleSymptomManual.trim()
    : copy.simpleBooking.symptomTypes.find((s) => s.key === simpleSymptomType)?.label ?? simpleSymptomType;

  // Scroll chatbot to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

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

  const handleSelectHospital = (nextHospitalId: number) => {
    if (!Number.isFinite(nextHospitalId) || nextHospitalId <= 0) return;
    setSelectedHospitalId(nextHospitalId);
    try {
      localStorage.setItem(PORTAL_HOSPITAL_KEY, String(nextHospitalId));
      const url = new URL(window.location.href);
      url.searchParams.set('hospital_id', String(nextHospitalId));
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Ignore storage or URL errors
    }

    if (nextHospitalId !== selectedHospitalId) {
      setHospitalDetail(null);
      setHospitalDetailError('');
      setHospitalDetailLoading(true);
      setHospitalDoctorsCount(0);
      setHospitalDoctorsPreview([]);
      setDepartmentSelectionMode('auto');
      setSelectedDepartmentId(null);
      setSelectedDepartmentLabel('');
      setSimpleSelectedDoctorId('');
      setSimpleSelectedDoctor(null);
      setSimpleSelectedSlot('');
      setSelectedDoctorId('');
      setSelectedSlot('');
      setAnalysisResult(null);
      setApiDoctors([]);
      setSimpleRelatedDoctors([]);
    }
  };

  useEffect(() => {
    hospitalsRef.current = hospitals;
  }, [hospitals]);

  // Fetch public list of hospitals (with doctor-based discovery fallback)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setHospitalsLoading(true);
      setHospitalsError('');
      const baseUrl = getPublicApiBaseUrl();
      let loadedHospitals: PublicHospitalItem[] = [];

      try {
        const res = await fetch(`${baseUrl}/public/hospitals`, {
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          loadedHospitals = extractHospitalListFromResponse(json);
        }
      } catch {
        // Fallback below
      }

      if (!loadedHospitals.length) {
        try {
          const docsRes = await fetch(`${baseUrl}/public/doctors`, {
            headers: { Accept: 'application/json' },
          });
          if (docsRes.ok) {
            const docsJson = await docsRes.json().catch(() => null);
            const docsArray =
              (Array.isArray(docsJson?.data) && docsJson.data) ||
              (Array.isArray(docsJson?.data?.items) && docsJson.data.items) ||
              (Array.isArray(docsJson?.items) && docsJson.items) ||
              (Array.isArray(docsJson) && docsJson) ||
              [];
            const discovered: Record<number, PublicHospitalItem> = {};
            docsArray.forEach((doc: any) => {
              const hid = Number(doc?.hospital_id ?? doc?.hospital?.id ?? 0);
              if (!Number.isFinite(hid) || hid <= 0) return;
              const existing = discovered[hid];
              const hospObj = doc?.hospital && typeof doc.hospital === 'object' ? doc.hospital : {};
              const deptId = Number(doc?.department_id ?? 0);
              const deptName = asCleanText(doc?.department_name ?? doc?.department);
              const nextDepts = existing ? [...existing.departments] : [];
              if (deptId > 0 && deptName && !nextDepts.some((d) => d.department_id === deptId)) {
                nextDepts.push({ department_id: deptId, department_name: deptName } as Department);
              }
              if (!existing) {
                discovered[hid] = {
                  id: hid,
                  name:
                    asCleanText(doc?.hospital_name) ||
                    asCleanText(hospObj?.hospital_name) ||
                    asCleanText(hospObj?.name) ||
                    `Hospital #${hid}`,
                  address: asCleanText(doc?.hospital_address ?? hospObj?.address) || undefined,
                  city: asCleanText(doc?.city ?? hospObj?.city) || undefined,
                  state: asCleanText(doc?.state ?? hospObj?.state) || undefined,
                  phone: asCleanText(doc?.hospital_phone ?? hospObj?.phone) || undefined,
                  emergency_phone:
                    asCleanText(doc?.emergency_phone ?? hospObj?.emergency_phone ?? hospObj?.emergency_contact) ||
                    undefined,
                  is_active: true,
                  departments: nextDepts,
                };
              } else {
                existing.departments = nextDepts;
              }
            });
            loadedHospitals = Object.values(discovered);
          }
        } catch {
          // Ignore discovery error
        }
      }

      if (cancelled) return;

      if (!loadedHospitals.length) {
        setHospitals([]);
        setHospitalsError('Unable to load hospital directory right now.');
        setHospitalsLoading(false);
        return;
      }

      setHospitals(loadedHospitals);
      setHospitalsLoading(false);

      let queryHospitalId: number | null = null;
      try {
        const params = new URLSearchParams(window.location.search);
        const parsedQuery = Number(params.get('hospital_id') || params.get('hospitalId') || '');
        if (Number.isFinite(parsedQuery) && parsedQuery > 0) {
          queryHospitalId = parsedQuery;
        }
      } catch {
        // Ignore URL errors
      }

      setSelectedHospitalId((prev) => {
        if (prev && (loadedHospitals.some((h) => h.id === prev) || queryHospitalId === prev)) {
          return prev;
        }
        const firstId = loadedHospitals[0].id;
        try {
          localStorage.setItem(PORTAL_HOSPITAL_KEY, String(firstId));
        } catch {
          // Ignore storage error
        }
        return firstId;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [hospitalRefreshKey]);

  // Fetch full details (emergency phone, address, location, departments) for selected hospital_id
  useEffect(() => {
    let cancelled = false;
    const baseUrl = getPublicApiBaseUrl();

    (async () => {
      await Promise.resolve();
      if (cancelled) return;

      if (!selectedHospitalId) {
        setHospitalDetail(null);
        setHospitalDetailError('');
        setHospitalDetailLoading(false);

        if (!hospitalsLoading) {
          const deptMap: Record<number, Department> = {};
          const docPreviews: Array<{ name: string; specialty: string; department: string }> = [];
          try {
            const docsRes = await fetch(`${baseUrl}/public/doctors`, {
              headers: { Accept: 'application/json' },
            });
            if (docsRes.ok) {
              const json = await docsRes.json().catch(() => null);
              const docsArr =
                (Array.isArray(json?.data) && json.data) ||
                (Array.isArray(json?.data?.items) && json.data.items) ||
                (Array.isArray(json?.items) && json.items) ||
                (Array.isArray(json) && json) ||
                [];
              docsArr.forEach((doc: Record<string, unknown>) => {
                if (doc?.is_active === false || doc?.active === false || doc?.isActive === false) return;
                const docName = asCleanText(doc?.name);
                const id = Number(doc?.department_id ?? 0);
                const name = asCleanText(doc?.department_name ?? doc?.department);
                if (docName) {
                  docPreviews.push({
                    name: docName,
                    specialty: asCleanText(doc?.specialty) || name,
                    department: name,
                  });
                }
                if (id > 0 && name && !deptMap[id]) {
                  deptMap[id] = { department_id: id, department_name: name } as Department;
                }
              });
            }
          } catch {
            // Ignore doctor fetch error
          }
          if (!cancelled) {
            setApiDepartments(Object.values(deptMap));
            setHospitalDoctorsCount(docPreviews.length);
            setHospitalDoctorsPreview(docPreviews);
          }
        }
        return;
      }

      setHospitalDetail(null);
      setHospitalDetailLoading(true);
      setHospitalDetailError('');

      let fetchedHospital: PublicHospitalItem | null = null;
      const listMatch = hospitalsRef.current.find((h) => h.id === selectedHospitalId) ?? null;

      try {
        const res = await fetch(`${baseUrl}/public/hospitals/${selectedHospitalId}`, {
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          fetchedHospital = extractSingleHospitalFromResponse(json);
        } else {
          setHospitalDetailError(`Could not refresh details for Hospital #${selectedHospitalId}.`);
        }
      } catch {
        setHospitalDetailError(`Could not reach server for Hospital #${selectedHospitalId} details.`);
      }

      if (cancelled) return;

      const mergedHospital: PublicHospitalItem | null = fetchedHospital
        ? {
            ...listMatch,
            ...fetchedHospital,
            tagline: fetchedHospital.tagline || listMatch?.tagline,
            description: fetchedHospital.description || listMatch?.description,
            accreditation: fetchedHospital.accreditation || listMatch?.accreditation,
            address: fetchedHospital.address || listMatch?.address,
            city: fetchedHospital.city || listMatch?.city,
            state: fetchedHospital.state || listMatch?.state,
            pincode: fetchedHospital.pincode || listMatch?.pincode,
            phone: fetchedHospital.phone || listMatch?.phone,
            emergency_phone: fetchedHospital.emergency_phone || listMatch?.emergency_phone,
            email: fetchedHospital.email || listMatch?.email,
            website: fetchedHospital.website || listMatch?.website,
            timings: fetchedHospital.timings || listMatch?.timings,
            latitude: fetchedHospital.latitude ?? listMatch?.latitude ?? null,
            longitude: fetchedHospital.longitude ?? listMatch?.longitude ?? null,
            map_url: fetchedHospital.map_url || listMatch?.map_url,
            logo_url: fetchedHospital.logo_url || listMatch?.logo_url,
            beds_count: fetchedHospital.beds_count ?? listMatch?.beds_count ?? null,
            departments:
              fetchedHospital.departments.length > 0
                ? fetchedHospital.departments
                : listMatch?.departments ?? [],
          }
        : listMatch;

      setHospitalDetail(mergedHospital);
      setHospitalDetailLoading(false);

      const deptMap: Record<number, Department> = {};
      const docPreviews: Array<{ name: string; specialty: string; department: string }> = [];
      (mergedHospital?.departments ?? []).forEach((d) => {
        if (d.department_id > 0 && d.department_name && !deptMap[d.department_id]) {
          deptMap[d.department_id] = d;
        }
      });

      try {
        const docsRes = await fetch(
          `${baseUrl}/public/doctors?hospital_id=${encodeURIComponent(String(selectedHospitalId))}`,
          { headers: { Accept: 'application/json' } }
        );
        if (docsRes.ok) {
          const docsJson = await docsRes.json().catch(() => null);
          const docsArr =
            (Array.isArray(docsJson?.data) && docsJson.data) ||
            (Array.isArray(docsJson?.data?.items) && docsJson.data.items) ||
            (Array.isArray(docsJson?.items) && docsJson.items) ||
            (Array.isArray(docsJson) && docsJson) ||
            [];
          docsArr.forEach((doc: Record<string, unknown>) => {
            if (doc?.is_active === false || doc?.active === false || doc?.isActive === false) return;
            const hospObj = doc?.hospital && typeof doc.hospital === 'object' ? (doc.hospital as Record<string, unknown>) : null;
            const docHospitalId = Number(doc?.hospital_id ?? hospObj?.id ?? 0);
            if (docHospitalId && docHospitalId !== selectedHospitalId) return;
            const docName = asCleanText(doc?.name);
            const deptName = asCleanText(doc?.department_name ?? doc?.department);
            if (docName) {
              docPreviews.push({
                name: docName,
                specialty: asCleanText(doc?.specialty) || deptName,
                department: deptName,
              });
            }
            const id = Number(doc?.department_id ?? 0);
            if (id > 0 && deptName && !deptMap[id]) {
              deptMap[id] = { department_id: id, department_name: deptName } as Department;
            }
          });
        }
      } catch {
        // Keep departments from hospital detail
      }

      if (!Object.keys(deptMap).length) {
        try {
          const fallbackRes = await fetch(
            `${baseUrl}/departments?page=1&size=100&hospital_id=${encodeURIComponent(String(selectedHospitalId))}`,
            { headers: { Accept: 'application/json' } }
          );
          if (fallbackRes.ok) {
            const fallbackJson = await fallbackRes.json().catch(() => null);
            const fallbackDepts = normalizeHospitalDepartments(
              fallbackJson?.data?.items ??
                (Array.isArray(fallbackJson?.data) ? fallbackJson.data : fallbackJson?.items) ??
                []
            );
            fallbackDepts.forEach((d) => {
              if (!deptMap[d.department_id]) {
                deptMap[d.department_id] = d;
              }
            });
          }
        } catch {
          // Optional endpoint may require auth; ignore safely
        }
      }

      if (!cancelled) {
        setApiDepartments(Object.values(deptMap));
        setHospitalDoctorsCount(docPreviews.length);
        setHospitalDoctorsPreview(docPreviews);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedHospitalId, hospitalRefreshKey, hospitalsLoading]);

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

  // Load public doctors from API filtered by hospital_id, department_id, and date
  useEffect(() => {
    if (!selectedDepartmentId && !selectedDepartmentLabel) {
      setApiDoctors([]);
      setSimpleRelatedDoctors([]);
      return;
    }

    if (hospitals.length > 0 && !selectedHospitalId) {
      setApiDoctors([]);
      setSimpleRelatedDoctors([]);
      return;
    }

    let cancelled = false;
    const fetchDoctors = async () => {
      setDoctorsLoading(true);
      try {
        const activeDate = bookingMode === 'quick'
          ? simpleBookingDate
          : (bookingDate || getDefaultBookingDate());
        const searchParams = new URLSearchParams();
        if (selectedHospitalId) {
          searchParams.set('hospital_id', String(selectedHospitalId));
        }
        if (selectedDepartmentId) {
          searchParams.set('department_id', String(selectedDepartmentId));
        }
        if (activeDate) {
          searchParams.set('date', activeDate);
        }

        const baseUrl = getPublicApiBaseUrl();
        const queryString = searchParams.toString();
        const response = await fetch(
          `${baseUrl}/public/doctors${queryString ? `?${queryString}` : ''}`,
          { headers: { Accept: 'application/json' } }
        );
        const res = response.ok ? await response.json().catch(() => null) : null;
        if (cancelled) return;

        const rawDoctorsList: any[] =
          (Array.isArray(res?.data) && res.data) ||
          (Array.isArray(res?.data?.items) && res.data.items) ||
          (Array.isArray(res?.items) && res.items) ||
          (Array.isArray(res) && res) ||
          [];

        if (rawDoctorsList.length > 0) {
          const convert24hTo12h = (timeStr: string): string => {
            const [hoursStr, minutesStr] = timeStr.split(':');
            let hours = parseInt(hoursStr, 10);
            const minutes = minutesStr ? parseInt(minutesStr, 10) : 0;
            if (!Number.isFinite(hours)) return timeStr;
            const modifier = hours >= 12 ? 'PM' : 'AM';
            if (hours > 12) hours -= 12;
            if (hours === 0) hours = 12;
            const pad = (num: number) => String(num).padStart(2, '0');
            return `${pad(hours)}:${pad(minutes)} ${modifier}`;
          };

          const extractRawSlotTime = (slot: any): string | null => {
            if (typeof slot === 'string') return slot.trim() || null;
            if (slot && typeof slot === 'object') {
              if (slot.is_available === false || slot.is_booked === true || slot.available === false) {
                return null;
              }
              const candidate = slot.time ?? slot.appointment_time ?? slot.slot_time ?? slot.start_time;
              return typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null;
            }
            return null;
          };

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

          const activeDoctorsFromApi = rawDoctorsList.filter((doc: any) => {
            const isActive = doc?.is_active !== false && doc?.active !== false && doc?.isActive !== false;
            const docHospitalId = Number(doc?.hospital_id ?? doc?.hospital?.id ?? 0);
            const matchesHospital = !selectedHospitalId || !docHospitalId || docHospitalId === Number(selectedHospitalId);
            const isDateSelected = bookingMode === 'quick' ? Boolean(simpleBookingDate) : Boolean(bookingDate || getDefaultBookingDate());
            const rawSlots = Array.isArray(doc?.availability_slots) ? doc.availability_slots : null;
            const openSlots = rawSlots ? rawSlots.map(extractRawSlotTime).filter(Boolean) : null;
            const hasAvailability = isDateSelected
              ? (openSlots ? openSlots.length > 0 : true)
              : true;
            const deptName = asCleanText(doc?.department_name ?? doc?.department);
            const matchesDept = !selectedDepartmentId
              ? (!selectedDepartmentLabel ||
                (deptName && isSpecialtyRelevantToDepartment(deptName, selectedDepartmentLabel)) ||
                (doc?.specialty && isSpecialtyRelevantToDepartment(doc.specialty, selectedDepartmentLabel)))
              : (Number(doc?.department_id) === Number(selectedDepartmentId) ||
                (selectedDepartmentLabel && deptName && deptName.toLowerCase().trim() === selectedDepartmentLabel.toLowerCase().trim()));
            const isRelevant = !selectedDepartmentLabel || !doc?.specialty ||
              isSpecialtyRelevantToDepartment(doc.specialty, selectedDepartmentLabel);
            return isActive && matchesHospital && hasAvailability && matchesDept && isRelevant;
          });

          const mapped: PortalDoctor[] = activeDoctorsFromApi.map((doc: any, index: number) => {
            const openRawSlots = Array.isArray(doc.availability_slots)
              ? doc.availability_slots.map(extractRawSlotTime).filter((s: string | null): s is string => Boolean(s))
              : [];
            const availability = Array.from(new Set<string>(openRawSlots.map(convert24hTo12h)));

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
                  const full = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
                  const idx = full.findIndex(f => d.toLowerCase().startsWith(f.toLowerCase().slice(0, 3)));
                  return idx >= 0 ? DOW_TO_DAY[idx] : d.slice(0, 3);
                }
                return '';
              }).filter((d: any): d is string => Boolean(d));
            } else if (Array.isArray(doc.schedule) && doc.schedule.length > 0) {
              availableDays = Array.from(new Set<string>(doc.schedule.map((s: any) => (DOW_TO_DAY[s.day_of_week] ?? '') as string).filter((d: string) => d.length > 0)));
            }

            const deptName = asCleanText(doc.department_name ?? doc.department);
            if (availableDays && availableDays.length > 0) {
              availableDays = Array.from(new Set(availableDays));
            } else {
              availableDays = undefined;
            }

            const expRaw = doc.experience_years ?? doc.experience;
            const experience = typeof expRaw === 'number'
              ? `${expRaw} years`
              : (expRaw ? (String(expRaw).toLowerCase().includes('year') ? String(expRaw) : `${expRaw} years`) : '');

            const docHospitalId = Number(doc?.hospital_id ?? doc?.hospital?.id ?? 0) || selectedHospitalId || undefined;
            const docHospitalName =
              asCleanText(doc?.hospital_name ?? doc?.hospital?.name) || hospitalDetail?.name || undefined;

            const avatarUrl = asCleanText(doc.avatar_url ?? doc.profile_image ?? doc.avatar) || undefined;
            const ratingValue = typeof doc.rating === 'number' && Number.isFinite(doc.rating) ? doc.rating : null;
            const patientsServedValue =
              typeof doc.patients_served === 'number'
                ? doc.patients_served
                : (typeof doc.patientsServed === 'number' ? doc.patientsServed : null);

            return {
              id: `pdoc-${doc.id}`,
              name: doc.name,
              specialty: asCleanText(doc.specialty) || deptName,
              department: deptName,
              departmentId: doc.department_id,
              hospitalId: docHospitalId,
              hospitalName: docHospitalName,
              qualification: asCleanText(doc.qualification ?? doc.degree) || undefined,
              consultationFee: doc.consultation_fee ?? doc.fee ?? undefined,
              experience,
              rating: ratingValue,
              patientsServed: patientsServedValue,
              availability,
              availableDays,
              aiRecommendation: asCleanText(doc.ai_recommendation ?? doc.bio) || undefined,
              isAiRecommended: index < 3,
              avatar: avatarUrl,
              email: asCleanText(doc.email) || undefined,
              phone: asCleanText(doc.phone) || hospitalDetail?.phone || undefined
            };
          });
          setApiDoctors(mapped);
          if (!(bookingMode === 'quick' && simpleBookingDate && mapped.length === 0)) {
            setSimpleRelatedDoctors(mapped);
          }
        } else {
          setApiDoctors([]);
          if (!(bookingMode === 'quick' && simpleBookingDate)) {
            setSimpleRelatedDoctors([]);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load public doctors from API:', err);
          setApiDoctors([]);
          if (!(bookingMode === 'quick' && simpleBookingDate)) {
            setSimpleRelatedDoctors([]);
          }
        }
      } finally {
        if (!cancelled) {
          setDoctorsLoading(false);
        }
      }
    };
    fetchDoctors();
    return () => {
      cancelled = true;
    };
  }, [selectedHospitalId, hospitals.length, hospitalDetail?.name, hospitalDetail?.phone, selectedDepartmentId, selectedDepartmentLabel, simpleBookingDate, bookingDate, bookingMode, refreshTrigger]);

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
          (!selectedHospitalId || !app.hospitalId || Number(app.hospitalId) === Number(selectedHospitalId)) &&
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
  }, [apiDoctors, simpleSelectedDoctorId, simpleBookingDate, appointments, selectedHospitalId]);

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
              (!selectedHospitalId || !app.hospitalId || Number(app.hospitalId) === Number(selectedHospitalId)) &&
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
            (!selectedHospitalId || !app.hospitalId || Number(app.hospitalId) === Number(selectedHospitalId)) &&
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
  }, [apiDoctors, selectedDoctorId, bookingDate, appointments, analysisResult, selectedHospitalId]);

  const changeLang = (next: PortalLang) => setLang(next);

  const selectedListHospital = hospitals.find((h) => h.id === selectedHospitalId) ?? null;
  const activeHospital: PublicHospitalItem | null =
    hospitalDetail && (!selectedHospitalId || hospitalDetail.id === selectedHospitalId)
      ? hospitalDetail
      : selectedListHospital;
  const activeHospitalName =
    activeHospital?.name ||
    (hospitalsLoading || hospitalDetailLoading ? 'Loading hospital...' : 'Hospital Portal');
  const activeEmergencyPhone = activeHospital?.emergency_phone || '';
  const toTelHref = (rawPhone: string): string => {
    const cleaned = rawPhone.replace(/\([^)]*\)/g, '').replace(/[^0-9A-Za-z+]/g, '');
    return cleaned ? `tel:${cleaned}` : '';
  };
  const activeEmergencyTelHref = toTelHref(activeEmergencyPhone);
  const activeGeneralPhone = activeHospital?.phone || '';
  const activeGeneralTelHref = toTelHref(activeGeneralPhone);
  const activeHospitalEmail = activeHospital?.email || '';
  const activeHospitalTimings = activeHospital?.timings || '';
  const activeHospitalAddress = formatHospitalAddress(activeHospital);
  const mapLinks = buildHospitalMapLinks(activeHospital);
  const locationLabels = LOCATION_LABELS[lang];
  const filteredHospitals = hospitalSearch.trim()
    ? hospitals.filter((h) => {
        const q = hospitalSearch.toLowerCase();
        const addr = formatHospitalAddress(h).toLowerCase();
        const depts = h.departments.map((d) => d.department_name.toLowerCase()).join(' ');
        return (
          h.name.toLowerCase().includes(q) ||
          addr.includes(q) ||
          (h.city && h.city.toLowerCase().includes(q)) ||
          depts.includes(q) ||
          String(h.id) === q
        );
      })
    : hospitals;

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
      const baseUrl = getPublicApiBaseUrl();
      const payload = {
        symptoms: symptomsInput,
        patient_name: patientName,
        patient_phone: patientMobile,
        gender: patientGender,
        ...(patientDob ? { dob: patientDob } : {}),
        ...(selectedHospitalId ? { hospital_id: selectedHospitalId } : {}),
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

      const rawInsightsText = Array.isArray(data.insights)
        ? data.insights.join(' ')
        : asCleanText(data.insights);

      // Map API response to UI analysisResult structure
      const mappedResult = {
        urgency: mapUrgency(data.urgency_level),
        confidenceScore: typeof data.confidence_score === 'number' ? Math.round(data.confidence_score * 100) : null,
        specialty: asCleanText(data.specialty) || asCleanText(data.department),
        department: asCleanText(data.department),
        department_id: data.department_id ?? null,
        suggestedDoctorId: data.suggested_doctor_id ? `pdoc-${data.suggested_doctor_id}` : '',
        suggestedDoctorName: asCleanText(data.suggested_doctor_name),
        explanation: rawInsightsText,
        insights: Array.isArray(data.insights)
          ? data.insights.filter((item: unknown): item is string => typeof item === 'string' && item.trim().length > 0)
          : (typeof data.insights === 'string' && data.insights.trim() ? [data.insights.trim()] : []),
        available_slots: Array.isArray(data.available_slots) ? data.available_slots : []
      };

      setAnalysisResult(mappedResult);
      if (mappedResult.suggestedDoctorId) {
        setSelectedDoctorId(mappedResult.suggestedDoctorId);
      }

      // Default the date and slot from API response when available
      if (mappedResult.available_slots.length > 0) {
        const firstSlot = mappedResult.available_slots[0];
        setBookingDate(firstSlot.appointment_date);
        setSelectedSlot(firstSlot.appointment_time);
      } else {
        setBookingDate(getDefaultBookingDate());
        setSelectedSlot('');
      }

      toast.success(copy.toasts.symptomDone);
    } catch (error: any) {
      console.error('Error analyzing symptoms:', error);
      showApiError(error, 'Failed to analyze symptoms');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Live microphone symptom dictation via Web Speech API
  const handleVoiceSymptomDictation = () => {
    if (isListening && speechRecRef.current) {
      speechRecRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecCtor = (
      window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      }
    ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      toast.info('Voice dictation is not supported in this browser. Please type your symptoms.');
      return;
    }

    try {
      const recognition = new SpeechRecCtor();
      recognition.lang = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setSymptomsInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      speechRecRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      toast.info('Could not start microphone dictation. Please type your symptoms.');
    }
  };

  // Book Appointment Action
  const handleBookAppointment = async (
    doc: PortalDoctor,
    date: string,
    slot: string,
    symptomsText: string,
    urgencyLevel: 'Low' | 'Medium' | 'High' | 'Critical',
    skipApiCall = false,
    apiReferenceId = ''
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

    let resolvedReference = apiReferenceId;
    const bookingSource: 'quick' | 'advanced' = skipApiCall ? 'quick' : 'advanced';

    if (!skipApiCall) {
      setIsBooking(true);
      const doctorId = parseInt(doc.id.replace('pdoc-', ''), 10);
      if (!Number.isFinite(doctorId) || doctorId <= 0) {
        toast.error('Please select a valid doctor from the hospital directory.');
        setIsBooking(false);
        return;
      }
      const convertTimeTo24h = (timeStr: string): string => {
        const match = timeStr.match(/^(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?$/i);
        if (!match) return timeStr;
        const hoursStr = match[1];
        const minutesStr = match[2];
        const secondsStr = match[3];
        const modifier = match[4];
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
        const baseUrl = getPublicApiBaseUrl();
        let response: Response;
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
              if (selectedHospitalId) {
                formData.append('hospital_id', String(selectedHospitalId));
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
            } catch (uploadErr) {
              console.error('Error uploading report:', uploadErr);
              showApiError(uploadErr, 'Report upload error');
              setIsBooking(false);
              return;
            }
          }

          const payload = {
            patient_name: patientName,
            patient_phone: patientMobile,
            gender: patientGender,
            ...(patientDob ? { dob: patientDob } : {}),
            ...(patientEmail.trim() ? { email: patientEmail.trim() } : {}),
            urgency_level: (urgencyLevel || 'low').toLowerCase(),
            ...(doc.specialty ? { specialty: doc.specialty } : {}),
            ...(typeof analysisResult?.confidenceScore === 'number'
              ? { confidence_score: analysisResult.confidenceScore / 100 }
              : {}),
            ...(analysisResult?.explanation ? { insights: analysisResult.explanation } : {}),
            doctor_id: doctorId,
            booking_date: date,
            booking_time: timeSlot24h,
            document_id: documentId,
            ...(selectedHospitalId ? { hospital_id: selectedHospitalId } : {}),
            ...(doc.departmentId || selectedDepartmentId
              ? { department_id: Number(doc.departmentId ?? selectedDepartmentId) }
              : {}),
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
            symptoms: symptomsText.trim(),
            ...(selectedHospitalId ? { hospital_id: selectedHospitalId } : {}),
            ...(doc.departmentId || selectedDepartmentId
              ? { department_id: Number(doc.departmentId ?? selectedDepartmentId) }
              : {}),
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

        const rawRef =
          responseData?.data?.appointment_number ??
          responseData?.data?.booking_id ??
          responseData?.data?.appointment_id ??
          responseData?.data?.id ??
          responseData?.appointment_id ??
          responseData?.id;
        resolvedReference = rawRef ? String(rawRef) : '';
      } catch (error) {
        console.error('Error booking appointment:', error);
        showApiError(error, 'API Booking error');
        setIsBooking(false);
        return;
      }
    }

    const newAppointment: PortalAppointment = {
      id: resolvedReference || 'CONFIRMED',
      hospitalId: doc.hospitalId ?? activeHospital?.id,
      hospitalName: doc.hospitalName ?? activeHospital?.name,
      bookingSource,
      doctorName: doc.name,
      specialty: doc.specialty,
      department: doc.department,
      date: date,
      time: slot,
      status: 'Upcoming',
      symptoms: symptomsText,
      urgency: urgencyLevel,
      aiConfidence: typeof analysisResult?.confidenceScore === 'number' ? analysisResult.confidenceScore : 0,
      aiRecommendations: analysisResult?.insights ?? [],
      reminderChannel: selectedReminderChannel,
      reminderSchedule: selectedReminderSchedule,
      reminderSent: bookingSource === 'advanced',
      avatar: doc.avatar
    };

    setAppointments(prev => [newAppointment, ...prev]);
    setLatestBookedAppointment(newAppointment);

    // Reset symptom and patient details state
    setPatientName('');
    setPatientMobile('');
    setMobileError('');
    setPatientGender('Male');
    setPatientDob('');
    setPatientEmail('');
    setSymptomsInput('');
    setAnalysisResult(null);
    setUploadedFile(null);
    setFileName('');
    setBookingDate(getDefaultBookingDate());
    setSelectedSlot('');

    // Reset simple booking wizard states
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
    setTimeout(() => scrollToSection('booking'), 100);
  };

  const resetSimpleWizard = () => {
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

  const handleSimpleBook = async () => {
    if (!simpleSelectedDoctor || !simpleBookingDate || !simpleSelectedSlot) return;
    if (hospitals.length > 0 && !selectedHospitalId) {
      toast.error('Please select a hospital campus before booking.');
      scrollToSection('hospitals');
      return;
    }

    const doctorId = parseInt(simpleSelectedDoctor.id.replace('pdoc-', ''), 10);
    if (!Number.isFinite(doctorId) || doctorId <= 0) {
      toast.error('Please select a valid doctor from the hospital directory.');
      return;
    }

    const urgency: 'Low' | 'Medium' | 'High' | 'Critical' = simpleMapping?.urgency ?? 'Low';
    setIsBooking(true);

    const convertTimeTo24h = (timeStr: string): string => {
      const match = timeStr.match(/^(\d+):(\d+)\s*(AM|PM)$/i);
      if (!match) return timeStr;
      const hoursStr = match[1];
      const minutesStr = match[2];
      const modifier = match[3];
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
      symptoms: simpleSymptomLabel.trim(),
      ...(selectedHospitalId ? { hospital_id: selectedHospitalId } : {}),
      ...(simpleSelectedDoctor.departmentId || selectedDepartmentId
        ? { department_id: Number(simpleSelectedDoctor.departmentId ?? selectedDepartmentId) }
        : {}),
    };

    try {
      const baseUrl = getPublicApiBaseUrl();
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

      const rawRef =
        responseData?.data?.appointment_number ??
        responseData?.data?.booking_id ??
        responseData?.data?.appointment_id ??
        responseData?.data?.id ??
        responseData?.appointment_id ??
        responseData?.id;

      handleBookAppointment(
        simpleSelectedDoctor,
        simpleBookingDate,
        simpleSelectedSlot,
        simpleSymptomLabel,
        urgency,
        true,
        rawRef ? String(rawRef) : ''
      );
      resetSimpleWizard();
    } catch (error) {
      console.error('Error booking appointment:', error);
      showApiError(error, 'API Booking error');
    } finally {
      setIsBooking(false);
    }
  };

  // Live hospital-aware assistant reply builder (zero mock names or static schedules)
  const buildLiveAssistantReply = (rawQuery: string): string => {
    const q = rawQuery.toLowerCase().trim();
    const hospLabel = activeHospital?.name || 'the selected hospital';

    const isEmergencyQuery =
      q.includes('emergency') ||
      q.includes('sos') ||
      q.includes('urgent') ||
      q.includes('आपात') ||
      q.includes('आणीबाणी');

    if (isEmergencyQuery) {
      const contactLine = [
        activeEmergencyPhone ? `Emergency Helpline: ${activeEmergencyPhone}` : '',
        activeGeneralPhone ? `Desk: ${activeGeneralPhone}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      const addrPart = activeHospitalAddress ? ` Location: ${activeHospitalAddress}.` : '';
      return `🚨 Emergency Guidance (${hospLabel}): ${
        contactLine || 'Please dial national emergency services (112) immediately.'
      }${addrPart} If experiencing severe chest pain or breathing difficulty, seek urgent medical attention right away.`;
    }

    if (
      q.includes('doctor') ||
      q.includes('specialist') ||
      q.includes('cardio') ||
      q.includes('neuro') ||
      q.includes('pediat') ||
      q.includes('डॉक्टर') ||
      q.includes('तज्ञ')
    ) {
      if (hospitalDoctorsPreview.length > 0) {
        const listed = hospitalDoctorsPreview
          .slice(0, 5)
          .map((d) => `${d.name}${d.specialty ? ` (${d.specialty})` : ''}`)
          .join(', ');
        return `Active doctors at ${hospLabel}: ${listed}${
          hospitalDoctorsPreview.length > 5 ? `, and ${hospitalDoctorsPreview.length - 5} more` : ''
        }. Select your symptom in Quick Booking or use Advanced AI Triage to view real-time available slots.`;
      }
      if (apiDepartments.length > 0) {
        const depts = apiDepartments.slice(0, 6).map((d) => d.department_name).join(', ');
        return `Available departments at ${hospLabel}: ${depts}. Choose a symptom category in the Booking section above to load available specialists and time slots.`;
      }
      return `Please select your hospital campus under the Hospitals section above to view available departments and specialists.`;
    }

    if (
      q.includes('hour') ||
      q.includes('timing') ||
      q.includes('open') ||
      q.includes('address') ||
      q.includes('location') ||
      q.includes('समय') ||
      q.includes('पता') ||
      q.includes('वेळ')
    ) {
      const parts = [
        activeHospitalTimings ? `Hours: ${activeHospitalTimings}.` : '',
        activeHospitalAddress ? `Address: ${activeHospitalAddress}.` : '',
        activeGeneralPhone ? `Phone: ${activeGeneralPhone}.` : '',
        activeEmergencyPhone ? `24/7 Emergency: ${activeEmergencyPhone}.` : '',
      ].filter(Boolean);
      return parts.length > 0
        ? `${hospLabel} — ${parts.join(' ')}`
        : `Select a hospital campus above to view its live address, timings, and phone numbers in the Location section.`;
    }

    if (
      q.includes('cancel') ||
      q.includes('reschedule') ||
      q.includes('manage') ||
      q.includes('रद्द') ||
      q.includes('पुनर्नियोज')
    ) {
      return `To view, reschedule, or cancel existing appointments with live hospital sync, please sign in to the Patient Portal using the Login button in the top navigation bar.`;
    }

    if (
      q.includes('fever') ||
      q.includes('cough') ||
      q.includes('pain') ||
      q.includes('symptom') ||
      q.includes('sick') ||
      q.includes('बुखार') ||
      q.includes('खांसी') ||
      q.includes('दर्द') ||
      q.includes('ताप')
    ) {
      return `You can select a symptom category under Quick Booking or describe your symptoms in Advanced AI Triage (#booking) at ${hospLabel} to get mapped to an active department and book real-time slots.`;
    }

    return `I am connected to ${hospLabel}${
      hospitals.length > 1 ? ` (${hospitals.length} campuses available)` : ''
    }. Ask me about doctors, timings, address, emergency helplines, or use the Booking section above to schedule an appointment.`;
  };

  // Chatbot Send Message Action
  const handleChatbotSend = (text: string) => {
    const messageToSend = text || chatbotInput;
    if (!messageToSend.trim()) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: messageToSend,
      timestamp: copy.chat.justNow
    };

    const botMsg: ChatMessage = {
      id: `msg-${Date.now() + 1}`,
      sender: 'bot',
      text: buildLiveAssistantReply(messageToSend),
      timestamp: copy.chat.justNow
    };

    setChatMessages(prev => [...prev, userMsg, botMsg]);
    setChatbotInput('');
  };

  const isPatientInfoValid = validatePatientDetails(patientName, patientMobile);
  const hasQuickSymptom = Boolean(simpleSymptomType || simpleSymptomManual.trim());
  const isQuickDateValid = Boolean(
    simpleBookingDate &&
    (!simpleSelectedDoctor?.availableDays?.length || simpleSelectedDoctor.availableDays.includes(getDayName(simpleBookingDate)))
  );
  const quickProgressStep = !isPatientInfoValid
    ? 1
    : !hasQuickSymptom
      ? 2
      : !simpleSelectedDoctorId
        ? 3
        : !(isQuickDateValid && simpleSelectedSlot)
          ? 4
          : 5;

  const quickProgressSteps = [
    { num: 1, label: copy.simpleBooking.steps.details, done: isPatientInfoValid },
    { num: 2, label: copy.simpleBooking.steps.symptom, done: hasQuickSymptom && Boolean(simpleMapping) },
    { num: 3, label: copy.simpleBooking.steps.doctor, done: Boolean(simpleSelectedDoctorId) },
    { num: 4, label: copy.simpleBooking.steps.schedule, done: isQuickDateValid && Boolean(simpleSelectedSlot) },
    { num: 5, label: copy.simpleBooking.steps.confirm, done: isPatientInfoValid && hasQuickSymptom && Boolean(simpleSelectedDoctorId) && isQuickDateValid && Boolean(simpleSelectedSlot) },
  ];

  return (
    <div
      ref={pageScrollRef}
      onScroll={(e) => setShowScrollTop(e.currentTarget.scrollTop > 380)}
      className="patient-portal-scope relative h-full min-h-0 w-full min-w-0 overflow-y-auto overflow-x-clip overscroll-y-contain scroll-smooth bg-[#f8fafc] text-slate-800 text-base leading-relaxed antialiased flex flex-col scrollbar-dark"
      style={{ fontFamily: PORTAL_FONT_FAMILY }}
    >
      {/* Clean radial ambient background (clipped cleanly, zero blur classes) */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] overflow-hidden z-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 60% at 15% 0%, rgba(79, 70, 229, 0.08), transparent 65%), radial-gradient(ellipse 65% 55% at 88% 10%, rgba(6, 182, 212, 0.08), transparent 60%)',
        }}
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-40 w-full shrink-0 border-b border-slate-200/80 bg-white/95 shadow-[0_2px_16px_rgba(15,23,42,0.05)]">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-3 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="shrink-0">
              <svg viewBox="0 0 100 100" className="h-9 w-9 sm:h-10 sm:w-10 drop-shadow-xs">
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
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-lg sm:text-xl font-black tracking-tight text-slate-900 truncate">
                  NexaCare
                </span>
                <span className="shrink-0 text-cyan-800 font-bold text-xs py-0.5 px-2 rounded-md bg-cyan-50 border border-cyan-200">
                  {copy.header.badge}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-500 font-medium truncate">{copy.header.subtitle}</p>
            </div>
          </div>

          {/* Desktop Quick Anchor Navigation */}
          <nav aria-label="Quick section navigation" className="hidden lg:flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/80 p-1">
            <button
              type="button"
              onClick={() => scrollToSection('hospitals')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition-all cursor-pointer"
            >
              Hospitals
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('booking')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition-all cursor-pointer"
            >
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('emergency')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-white hover:text-rose-600 hover:shadow-xs transition-all cursor-pointer"
            >
              Emergency
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('location')}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-white hover:text-indigo-600 hover:shadow-xs transition-all cursor-pointer"
            >
              Location
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {hospitals.length > 0 && (
              <div className="hidden md:flex items-center gap-1.5 shrink-0">
                {hospitals.length > 1 ? (
                  <select
                    aria-label="Select active hospital campus"
                    value={selectedHospitalId ?? ''}
                    onChange={(e) => handleSelectHospital(Number(e.target.value))}
                    className="h-9 px-3 rounded-full border border-indigo-200 bg-indigo-50/80 text-xs font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer max-w-[205px] truncate"
                  >
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}{h.city ? ` (${h.city})` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <button
                    type="button"
                    onClick={() => scrollToSection('location')}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-indigo-200 bg-indigo-50/80 text-xs font-bold text-indigo-900 max-w-[205px] truncate cursor-pointer"
                  >
                    <Building2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    <span className="truncate">{activeHospitalName}</span>
                  </button>
                )}
              </div>
            )}
            <LanguageDropdown lang={lang} onChange={changeLang} variant="light" />
            <div className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 text-xs shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-emerald-800 font-bold font-mono">{copy.header.dispatch}</span>
            </div>
            <Link
              to="/patient/login"
              className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-indigo-600 bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 hover:from-indigo-700 hover:via-blue-700 hover:to-cyan-700 !text-white text-sm font-bold shadow-md shadow-indigo-600/25 hover:shadow-lg hover:shadow-indigo-600/35 hover:-translate-y-0.5 active:translate-y-0 transition-all whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4 !text-white shrink-0" />
              <span className="!text-white">Login</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8 relative z-10 flex-grow shrink-0 space-y-6 sm:space-y-8">

        {/* --- HERO SECTION --- */}
        <section className="relative rounded-3xl overflow-hidden border border-slate-200/80 bg-gradient-to-br from-white via-indigo-50/40 to-cyan-50/35 p-6 sm:p-8 lg:p-11 shadow-[0_14px_40px_rgba(30,41,59,0.06)]">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 88% 18%, rgba(99, 102, 241, 0.08), transparent 42%), radial-gradient(circle at 12% 85%, rgba(6, 182, 212, 0.07), transparent 40%)',
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
            <div className="lg:col-span-7 space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 text-xs font-bold tracking-wider text-indigo-700 uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  {copy.hero.tag}
                </div>
                <button
                  type="button"
                  onClick={() => scrollToSection('hospitals')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100/70 text-xs font-bold text-emerald-800 transition-colors cursor-pointer max-w-full"
                >
                  <Building2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate max-w-[240px] sm:max-w-xs">
                    {activeHospitalName}
                    {activeHospital?.city ? ` · ${activeHospital.city}` : ''}
                  </span>
                  {hospitals.length > 1 && (
                    <span className="text-[11px] font-extrabold text-indigo-700 bg-white/90 px-1.5 py-0.5 rounded-full border border-indigo-200 shrink-0">
                      Switch ({hospitals.length})
                    </span>
                  )}
                </button>
              </div>

              <div className="space-y-3.5">
                <h2 className="text-3xl sm:text-4xl lg:text-[2.85rem] font-black text-slate-900 leading-[1.12] tracking-tight">
                  {copy.hero.title}
                </h2>
                <p className="text-base sm:text-lg text-slate-600 font-medium max-w-3xl leading-relaxed">
                  {copy.hero.description}
                </p>
              </div>

              {/* Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowChatbot(true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 !text-white text-sm font-bold shadow-lg shadow-indigo-600/25 hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4 !text-white" />
                  <span className="!text-white">{copy.hero.chatWithBot}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBookingMode('quick');
                    scrollToSection('booking');
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-indigo-50/50 hover:border-indigo-300 text-slate-800 text-sm font-bold transition-all cursor-pointer shadow-xs"
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="h-4 w-4 text-indigo-600" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('emergency')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-2xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/70 text-rose-700 text-sm font-bold transition-all cursor-pointer"
                >
                  <Phone className="h-4 w-4 text-rose-600" />
                  <span>{activeEmergencyPhone ? `Emergency · ${activeEmergencyPhone}` : '24/7 Emergency'}</span>
                </button>
              </div>

              {/* Active Campus Quick Info Strip + Trust Badges */}
              <div className="space-y-3 pt-1">
                {(activeHospitalAddress || activeEmergencyPhone) && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-2.5 text-xs shadow-2xs">
                    {activeHospitalAddress && (
                      <button
                        type="button"
                        onClick={() => scrollToSection('location')}
                        className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-indigo-600 transition-colors cursor-pointer min-w-0"
                      >
                        <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate max-w-[280px] sm:max-w-md">{activeHospitalAddress}</span>
                      </button>
                    )}
                    {activeHospitalAddress && activeEmergencyPhone && (
                      <span className="hidden sm:inline text-slate-300">|</span>
                    )}
                    {activeEmergencyTelHref && (
                      <a
                        href={activeEmergencyTelHref}
                        className="inline-flex items-center gap-1.5 font-bold text-rose-600 hover:text-rose-700 hover:underline shrink-0"
                      >
                        <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                        <span>24/7 Helpline: {activeEmergencyPhone}</span>
                      </a>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {[
                    { icon: <Sparkles className="h-3.5 w-3.5" />, label: 'AI Triage' },
                    { icon: <Clock className="h-3.5 w-3.5" />, label: '24/7 Support' },
                    { icon: <Calendar className="h-3.5 w-3.5" />, label: 'Instant Booking' },
                    { icon: <Languages className="h-3.5 w-3.5" />, label: 'Multi-language' },
                  ].map((badge, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 border border-slate-200/80 text-xs font-semibold text-slate-700 shadow-2xs"
                    >
                      <span className="text-indigo-600">{badge.icon}</span>
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* AI Clinical Agent Preview Card */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <div className="w-full lg:max-w-md xl:max-w-lg rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-7 shadow-[0_20px_50px_rgba(79,70,229,0.10)] relative overflow-hidden">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full shrink-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Online Now
                  </span>
                  <span className="text-xs font-semibold text-slate-500 truncate">
                    {hospitalDetailLoading ? 'Syncing campus...' : activeHospitalName}
                  </span>
                </div>

                <div className="flex flex-col items-center py-5 text-center space-y-4">
                  <div className="relative">
                    <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-indigo-50 via-blue-50 to-cyan-50 flex items-center justify-center border border-indigo-200/70 relative z-10 shadow-md shadow-indigo-500/10">
                      <Stethoscope className="h-9 w-9 text-indigo-600" />
                    </div>
                    <span className="absolute -bottom-1.5 -right-1.5 h-6 w-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center z-20 shadow-xs">
                      <Check className="h-3.5 w-3.5 text-white" />
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h4 className="text-base font-extrabold text-slate-900">{copy.hero.clinicalAgentTitle}</h4>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                      {copy.hero.clinicalAgentDesc}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 w-full pt-1">
                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                      <span className="block text-sm font-black text-indigo-600 font-mono">
                        {apiDepartments.length}
                      </span>
                      <span className="block text-xs text-slate-500 font-semibold">Departments</span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                      <span className="block text-sm font-black text-emerald-600 font-mono">
                        {hospitals.length}
                      </span>
                      <span className="block text-xs text-slate-500 font-semibold">
                        {hospitals.length === 1 ? 'Hospital' : 'Hospitals'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                      <span className="block text-sm font-black text-cyan-700 font-mono">
                        {hospitalDoctorsCount}
                      </span>
                      <span className="block text-xs text-slate-500 font-semibold">
                        {hospitalDoctorsCount === 1 ? 'Doctor' : 'Doctors'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold">
                    <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" />
                    <span>HIPAA Secure</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingMode('advanced');
                      scrollToSection('booking');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <span>Try AI Triage</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --- HOW IT WORKS STRIP --- */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {[
              { step: '01', icon: <MessageSquare className="h-5 w-5" />, title: 'Describe Symptoms', desc: 'Type or speak your health concerns in English, Hindi, or Marathi' },
              { step: '02', icon: <Sparkles className="h-5 w-5" />, title: 'AI Maps Specialists', desc: 'Smart triage matches your symptoms to the right clinical department' },
              { step: '03', icon: <Calendar className="h-5 w-5" />, title: 'Book Instantly', desc: 'Lock your preferred time slot with WhatsApp, SMS, or voice alerts' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-4 p-3.5 rounded-2xl border border-transparent hover:border-indigo-100 hover:bg-indigo-50/30 transition-all">
                <div className="h-11 w-11 rounded-xl bg-indigo-50 border border-indigo-200/70 flex items-center justify-center shrink-0 text-indigo-600 shadow-2xs">
                  {item.icon}
                </div>
                <div className="space-y-1 min-w-0">
                  <span className="inline-block text-xs font-extrabold text-indigo-600 uppercase tracking-wider">
                    Step {item.step}
                  </span>
                  <h4 className="text-base font-bold text-slate-900 leading-snug">{item.title}</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* --- MULTI-HOSPITAL CAMPUS DIRECTORY & SELECTOR --- */}
        <section id="hospitals" className="scroll-mt-24 w-full text-left">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start sm:items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                  <Hospital className="h-5 w-5 text-indigo-600" />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                      Select Hospital Campus
                    </h3>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {hospitals.length} {hospitals.length === 1 ? 'Hospital' : 'Hospitals'} Available
                    </span>
                    {selectedHospitalId && (
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active ID #{selectedHospitalId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 font-medium">
                    Choose a hospital to automatically load its doctors, departments, 24/7 emergency number, address, and Google Map location.
                  </p>
                </div>
              </div>

              {hospitals.length > 2 && (
                <div className="relative w-full lg:w-72 shrink-0">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={hospitalSearch}
                    onChange={(e) => setHospitalSearch(e.target.value)}
                    placeholder="Search hospital, city, department..."
                    aria-label="Filter hospitals"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:bg-white transition-all"
                  />
                </div>
              )}
            </div>

            {hospitalsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-xl bg-slate-200" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-slate-200 rounded w-3/4" />
                        <div className="h-3 bg-slate-200 rounded w-1/2" />
                      </div>
                    </div>
                    <div className="h-3 bg-slate-200 rounded w-full" />
                    <div className="h-3 bg-slate-200 rounded w-2/3" />
                    <div className="h-9 bg-slate-200 rounded-xl w-full mt-2" />
                  </div>
                ))}
              </div>
            ) : hospitalsError && hospitals.length === 0 ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-amber-900">{hospitalsError}</p>
                  <p className="text-xs text-amber-800">
                    Retry fetching active hospitals from the server.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHospitalRefreshKey((prev) => prev + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 !text-white text-xs font-bold transition-all cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <RefreshCw className="h-3.5 w-3.5 !text-white" />
                  <span className="!text-white">Retry Loading Hospitals</span>
                </button>
              </div>
            ) : filteredHospitals.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800">No hospitals matched &ldquo;{hospitalSearch}&rdquo;</p>
                <button
                  type="button"
                  onClick={() => setHospitalSearch('')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white text-xs font-bold cursor-pointer"
                >
                  <span className="!text-white">Show All {hospitals.length} Hospitals</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredHospitals.map((h) => {
                  const isSelected = h.id === selectedHospitalId;
                  const cardHospital = isSelected && activeHospital ? activeHospital : h;
                  const cardAddress = formatHospitalAddress(cardHospital) || locationLabels.notListed;
                  const cardEmergency = cardHospital.emergency_phone || (isSelected ? activeEmergencyPhone : '');
                  const initials = cardHospital.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((word) => word[0]?.toUpperCase() ?? '')
                    .join('') || 'HC';
                  const logoImgKey = `hosp-${h.id}`;

                  return (
                    <div
                      key={h.id}
                      className={`rounded-2xl border-2 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all duration-200 ${
                        isSelected
                          ? 'border-indigo-600 bg-gradient-to-br from-indigo-50/75 via-white to-cyan-50/50 shadow-lg shadow-indigo-500/10'
                          : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md'
                      }`}
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {cardHospital.logo_url && !brokenImages[logoImgKey] ? (
                              <img
                                src={cardHospital.logo_url}
                                alt={cardHospital.name}
                                onError={() => setBrokenImages((prev) => ({ ...prev, [logoImgKey]: true }))}
                                className="h-12 w-12 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                              />
                            ) : (
                              <div
                                className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-sm ${
                                  isSelected
                                    ? 'bg-indigo-600 !text-white shadow-sm shadow-indigo-600/25'
                                    : 'bg-indigo-50 border border-indigo-200 text-indigo-700'
                                }`}
                              >
                                <span className={isSelected ? '!text-white' : ''}>{initials}</span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-mono font-bold text-slate-500">
                                  ID #{cardHospital.id}
                                </span>
                                {cardHospital.accreditation && (
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    {cardHospital.accreditation}
                                  </span>
                                )}
                              </div>
                              <h4 className="text-base font-extrabold text-slate-900 leading-snug mt-0.5">
                                {cardHospital.name}
                              </h4>
                              {cardHospital.tagline && (
                                <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{cardHospital.tagline}</p>
                              )}
                            </div>
                          </div>

                          {isSelected && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 !text-white text-[11px] font-bold shrink-0 shadow-xs">
                              <Check className="h-3 w-3 !text-white" />
                              <span className="!text-white">Selected</span>
                            </span>
                          )}
                        </div>

                        <div className="space-y-2 text-xs">
                          <div className="flex items-start gap-2 text-slate-600">
                            <MapPin className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                            <span className="font-medium leading-relaxed">{cardAddress}</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                              <Phone className="h-3 w-3 shrink-0" />
                              SOS: {cardEmergency || locationLabels.notListed}
                            </span>
                            {cardHospital.phone && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 font-semibold">
                                <PhoneCall className="h-3 w-3 text-indigo-600 shrink-0" />
                                {cardHospital.phone}
                              </span>
                            )}
                          </div>

                          {cardHospital.departments.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {cardHospital.departments.slice(0, 3).map((dept) => (
                                <span
                                  key={dept.department_id}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]"
                                >
                                  {dept.department_name}
                                </span>
                              ))}
                              {cardHospital.departments.length > 3 && (
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                                  +{cardHospital.departments.length - 3} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectHospital(h.id);
                            scrollToSection('booking');
                          }}
                          className={`col-span-6 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-600 hover:bg-emerald-700 !text-white shadow-sm shadow-emerald-600/20'
                              : 'bg-indigo-600 hover:bg-indigo-700 !text-white shadow-sm shadow-indigo-600/20'
                          }`}
                        >
                          <Calendar className="h-3.5 w-3.5 !text-white shrink-0" />
                          <span className="!text-white">{isSelected ? 'Book Here' : 'Select & Book'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectHospital(h.id);
                            scrollToSection('emergency');
                          }}
                          className="col-span-3 inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all cursor-pointer"
                        >
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>SOS</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectHospital(h.id);
                            scrollToSection('location');
                          }}
                          className="col-span-3 inline-flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 hover:text-indigo-700 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>Map</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* --- APPOINTMENT BOOKING TOGGLE + FORMS --- */}
        <section id="booking" className="scroll-mt-24 w-full flex flex-col gap-6 text-left" aria-label="Appointment booking">

          {/* Active Hospital Context Banner inside Booking */}
          {hospitals.length > 0 && (
            <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-cyan-50/60 p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 shadow-2xs">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-sm shadow-indigo-600/20">
                  <Building2 className="h-5 w-5 !text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                      Booking Appointment At
                    </span>
                    {selectedHospitalId && (
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700">
                        Hospital ID #{selectedHospitalId}
                      </span>
                    )}
                    {hospitalDetailLoading && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                        <RefreshCw className="h-3 w-3 animate-spin text-indigo-600" />
                        Syncing campus...
                      </span>
                    )}
                  </div>
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {activeHospitalName}
                  </p>
                  <p className="text-xs text-slate-600 font-medium truncate">
                    {[activeHospitalAddress, activeEmergencyPhone ? `Emergency: ${activeEmergencyPhone}` : '']
                      .filter(Boolean)
                      .join(' · ') || locationLabels.notListed}
                  </p>
                </div>
              </div>

              {hospitals.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {hospitals.slice(0, 4).map((h) => {
                    const active = h.id === selectedHospitalId;
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => handleSelectHospital(h.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-indigo-600 !text-white shadow-xs'
                            : 'border border-slate-200 bg-white hover:border-indigo-300 text-slate-700'
                        }`}
                      >
                        <span className={active ? '!text-white' : ''}>{h.name}</span>
                      </button>
                    );
                  })}
                  {hospitals.length > 4 && (
                    <button
                      type="button"
                      onClick={() => scrollToSection('hospitals')}
                      className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer"
                    >
                      All ({hospitals.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Latest Session Booking Receipt */}
          <AnimatePresence>
            {latestBookedAppointment && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`rounded-2xl border-2 p-5 sm:p-6 shadow-md ${
                  latestBookedAppointment.status === 'Cancelled'
                    ? 'border-rose-300 bg-rose-50/70'
                    : 'border-emerald-400 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                      latestBookedAppointment.status === 'Cancelled'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                    }`}>
                      <CheckCircle className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold text-slate-900">
                          {latestBookedAppointment.status === 'Cancelled'
                            ? 'Appointment Cancelled'
                            : 'Appointment Confirmed'}
                        </h3>
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                          {latestBookedAppointment.id}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-700">
                        {latestBookedAppointment.doctorName}
                        {latestBookedAppointment.specialty ? ` · ${latestBookedAppointment.specialty}` : ''}
                        {latestBookedAppointment.department ? ` (${latestBookedAppointment.department})` : ''}
                      </p>
                      {latestBookedAppointment.hospitalName && (
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span>{latestBookedAppointment.hospitalName}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                          {formatBookingDate(latestBookedAppointment.date, lang)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Clock className="h-3.5 w-3.5 text-indigo-600" />
                          {latestBookedAppointment.time}
                        </span>
                        {latestBookedAppointment.bookingSource === 'advanced' && (
                          <span className="inline-flex items-center gap-1">
                            <Bell className="h-3.5 w-3.5 text-cyan-700" />
                            {latestBookedAppointment.reminderChannel} ({latestBookedAppointment.reminderSchedule})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                      to="/patient/login"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 text-xs font-bold transition-all"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Patient Portal</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setLatestBookedAppointment(null)}
                      aria-label="Dismiss booking receipt"
                      className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 transition-all cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mode selector - Dual Interactive Cards */}
          <div className="w-full space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                {copy.booking.sectionTitle}
              </h3>
              <p className="text-sm text-slate-500 font-semibold">
                {copy.bookingToggle.selectPrompt}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setBookingMode('quick')}
                aria-pressed={bookingMode === 'quick'}
                className={`group relative flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all duration-200 overflow-hidden cursor-pointer ${bookingMode === 'quick'
                  ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 via-white to-teal-50/60 shadow-lg shadow-emerald-500/10'
                  : 'border-slate-200 bg-white hover:border-emerald-300 hover:shadow-md'
                  }`}
              >
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${bookingMode === 'quick'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                  : 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100'
                  }`}>
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <span className={`block text-base font-extrabold transition-colors ${bookingMode === 'quick' ? 'text-emerald-900' : 'text-slate-900'}`}>
                    {copy.bookingToggle.quickButton}
                  </span>
                  <span className="block text-xs text-slate-600 font-medium mt-0.5 leading-snug">
                    {copy.simpleBooking.sectionSubtitle}
                  </span>
                </div>
                {bookingMode === 'quick' && (
                  <div className="absolute top-3.5 right-3.5">
                    <span className="h-6 w-6 rounded-full bg-emerald-600 flex items-center justify-center shadow-xs">
                      <Check className="h-3.5 w-3.5 text-white" />
                    </span>
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => setBookingMode('advanced')}
                aria-pressed={bookingMode === 'advanced'}
                className={`group relative flex items-center gap-4 p-5 rounded-2xl border-2 text-left transition-all duration-200 overflow-hidden cursor-pointer ${bookingMode === 'advanced'
                  ? 'border-indigo-500 bg-gradient-to-br from-indigo-50 via-white to-blue-50/60 shadow-lg shadow-indigo-500/10'
                  : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-md'
                  }`}
              >
                <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${bookingMode === 'advanced'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : 'bg-indigo-50 text-indigo-700 group-hover:bg-indigo-100'
                  }`}>
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <span className={`block text-base font-extrabold transition-colors ${bookingMode === 'advanced' ? 'text-indigo-900' : 'text-slate-900'}`}>
                    {copy.bookingToggle.advancedButton}
                  </span>
                  <span className="block text-xs text-slate-600 font-medium mt-0.5 leading-snug">
                    {copy.advancedBooking.sectionSubtitle}
                  </span>
                </div>
                {bookingMode === 'advanced' && (
                  <div className="absolute top-3.5 right-3.5">
                    <span className="h-6 w-6 rounded-full bg-indigo-600 flex items-center justify-center shadow-xs">
                      <Check className="h-3.5 w-3.5 text-white" />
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
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
              >
                {/* --- QUICK BOOKING --- */}
                <article className="w-full rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 lg:p-8 shadow-[0_10px_32px_rgba(15,23,42,0.05)]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-extrabold tracking-tight text-slate-900">
                        {copy.simpleBooking.sectionTitle}
                      </h3>
                      <p className="text-sm text-slate-500 font-medium mt-0.5">{copy.simpleBooking.sectionSubtitle}</p>
                    </div>
                    <span className="self-start sm:self-auto shrink-0 text-xs font-bold py-1 px-3 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {copy.simpleBooking.quickBadge}
                    </span>
                  </div>

                  {/* Live 5-Step Progress Indicator */}
                  <div className="py-4 border-b border-slate-100 overflow-x-auto no-scrollbar">
                    <div className="flex items-center justify-between gap-2 min-w-[520px]">
                      {quickProgressSteps.map((step, idx) => {
                        const isCurrent = quickProgressStep === step.num;
                        return (
                          <React.Fragment key={step.num}>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-extrabold transition-all ${
                                  step.done
                                    ? 'bg-emerald-600 text-white'
                                    : isCurrent
                                      ? 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-500/40'
                                      : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {step.done ? <Check className="h-3.5 w-3.5" /> : step.num}
                              </span>
                              <span
                                className={`text-xs font-bold whitespace-nowrap ${
                                  step.done || isCurrent ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                            {idx < quickProgressSteps.length - 1 && (
                              <div className={`h-0.5 flex-1 min-w-[16px] rounded-full transition-colors ${step.done ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-6 pt-6">
                    {/* 1. Patient Details */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="flex items-center justify-between text-xs uppercase font-bold text-slate-600 tracking-wider">
                          <span>{copy.booking.patientName} *</span>
                          {patientName.trim().length > 1 && (
                            <span className="text-emerald-700 inline-flex items-center gap-1 normal-case">
                              <Check className="h-3.5 w-3.5" /> Valid
                            </span>
                          )}
                        </label>
                        <input
                          type="text"
                          value={patientName}
                          onChange={(e) => setPatientName(e.target.value.replace(/^\s+/, ''))}
                          placeholder={copy.booking.patientNamePlaceholder}
                          className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 placeholder-slate-400 transition-all"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="flex items-center justify-between text-xs uppercase font-bold text-slate-600 tracking-wider">
                          <span>{copy.booking.mobile} *</span>
                          {patientMobile.length === 10 && /^[6-9]\d{9}$/.test(patientMobile) && (
                            <span className="text-emerald-700 inline-flex items-center gap-1 normal-case">
                              <Check className="h-3.5 w-3.5" /> 10 digits
                            </span>
                          )}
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
                          className={`w-full bg-white border ${mobileError ? 'border-rose-400' : 'border-slate-300 focus:border-emerald-500'} rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/15 placeholder-slate-400 transition-all`}
                        />
                        {mobileError && <p className="text-xs text-rose-600 font-semibold">{mobileError}</p>}
                      </div>
                    </div>

                    {/* 2. Symptoms */}
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                          {copy.simpleBooking.symptomTypeLabel} *
                        </label>
                        <span className="text-xs text-slate-500 font-medium">
                          {copy.simpleBooking.symptomTypeHint}
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        value={simpleSymptomManual}
                        onChange={(e) => {
                          setSimpleSymptomManual(e.target.value);
                          setDepartmentSelectionMode('auto');
                          if (e.target.value.trim()) setSimpleSymptomType('');
                        }}
                        placeholder={copy.simpleBooking.manualSymptomPlaceholder}
                        className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm font-medium text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 placeholder-slate-400 leading-relaxed transition-all"
                      />
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {copy.simpleBooking.symptomTypes.map((opt) => {
                          const isSelected = simpleSymptomType === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setDepartmentSelectionMode('auto');
                                setSimpleSymptomType(opt.key);
                                setSimpleSymptomManual('');
                              }}
                              className={`px-3.5 py-2 rounded-xl border text-sm font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900 shadow-2xs'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300'
                              }`}
                            >
                              {isSelected && <Check className="h-3.5 w-3.5 text-emerald-700 shrink-0" />}
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Doctor Selection */}
                    {(() => {
                      const symptomText = simpleSymptomManual.trim();
                      if (!symptomText && !simpleSymptomType) {
                        return null;
                      }
                      const docList = simpleRelatedDoctors;

                      if (!simpleMapping) {
                        return (
                          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 sm:p-5 space-y-3">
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
                                className="px-4 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-700 hover:bg-rose-100/50 transition-all shadow-2xs cursor-pointer"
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
                                className="px-4 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-2xs"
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

                      if (doctorsLoading && docList.length === 0) {
                        return (
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 flex items-center gap-3 text-sm font-semibold text-slate-600">
                            <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
                            <span>Finding specialists in {selectedDepartmentLabel || simpleMapping.department}...</span>
                          </div>
                        );
                      }

                      if (docList.length === 0) {
                        return (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 space-y-3">
                            {selectedDepartmentLabel && (
                              <p className="text-sm font-bold text-amber-900">
                                Department: {selectedDepartmentLabel}
                              </p>
                            )}
                            <p className="text-sm text-amber-800 font-semibold leading-relaxed">
                              {simpleBookingDate
                                ? 'No doctors available in this department for the selected date. Try choosing another date or specialization.'
                                : 'No doctors available in this department right now. Please select another specialization or contact hospital support.'}
                            </p>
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
                                className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-800 hover:bg-amber-100/50 transition-all shadow-2xs cursor-pointer"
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
                                className="px-4 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                                value=""
                              >
                                <option value="" disabled>Select Specialization Manually</option>
                                {apiDepartments.map((dept) => (
                                  <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                ))}
                              </select>
                              {(activeGeneralTelHref || activeEmergencyTelHref) ? (
                                <a
                                  href={activeGeneralTelHref || activeEmergencyTelHref}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white text-sm font-bold transition-all shadow-2xs text-center inline-flex items-center justify-center gap-1.5"
                                >
                                  <Phone className="h-4 w-4 !text-white" />
                                  <span className="!text-white">Contact Hospital Support</span>
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => scrollToSection('location')}
                                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white text-sm font-bold transition-all shadow-2xs text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  <MapPin className="h-4 w-4 !text-white" />
                                  <span className="!text-white">View Hospital Contact</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <label className="text-xs uppercase font-bold text-slate-600 tracking-wider">
                                {copy.simpleBooking.selectDoctor}
                              </label>
                              {selectedDepartmentLabel && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                                  <Building2 className="h-3 w-3 text-emerald-600" />
                                  {selectedDepartmentLabel}
                                </span>
                              )}
                            </div>

                            {apiDepartments.length > 0 && (
                              <select
                                aria-label="Switch Department"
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
                                value={selectedDepartmentId ?? ''}
                                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700 focus:outline-none focus:border-emerald-500"
                              >
                                <option value="" disabled>Switch Department</option>
                                {apiDepartments.map((dept) => (
                                  <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                ))}
                              </select>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                            {docList.map((doc) => {
                              const isSelected = simpleSelectedDoctorId === doc.id;
                              return (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => {
                                    setSimpleSelectedDoctorId(doc.id);
                                    setSimpleSelectedDoctor(doc);
                                    const nextDates = getAvailableDatesForDoctor(doc.availableDays);
                                    setSimpleBookingDate(nextDates[0] ?? '');
                                    setSimpleSelectedSlot('');
                                  }}
                                  className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                                    isSelected
                                      ? 'border-emerald-500 bg-emerald-50/70 shadow-md shadow-emerald-500/10'
                                      : 'border-slate-200 bg-white hover:border-emerald-300'
                                  }`}
                                >
                                  {(!doc.avatar || brokenImages[doc.id]) ? (
                                    <div className="h-12 w-12 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center shrink-0">
                                      <span className="text-emerald-700 font-bold text-sm">
                                        {doc.name.split(' ').map((n) => n[0]).join('')}
                                      </span>
                                    </div>
                                  ) : (
                                    <img
                                      src={doc.avatar}
                                      alt={doc.name}
                                      onError={() => setBrokenImages((prev) => ({ ...prev, [doc.id]: true }))}
                                      className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-sm font-extrabold text-slate-900 truncate">{doc.name}</span>
                                      {typeof doc.rating === 'number' && doc.rating > 0 && (
                                        <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md shrink-0">
                                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                          {doc.rating.toFixed(1)}
                                        </span>
                                      )}
                                    </div>
                                    <span className="block text-xs text-emerald-700 font-bold truncate mt-0.5">
                                      {doc.specialty}{doc.qualification ? ` · ${doc.qualification}` : ''}
                                    </span>
                                    {(() => {
                                      const metaParts = [
                                        doc.experience ? `${doc.experience} exp` : '',
                                        doc.availableDays?.length ? doc.availableDays.join(', ') : '',
                                        doc.consultationFee !== undefined && doc.consultationFee !== null && String(doc.consultationFee).trim() !== ''
                                          ? `Fee: ₹${doc.consultationFee}`
                                          : '',
                                      ].filter(Boolean);
                                      if (!metaParts.length) return null;
                                      return (
                                        <span className="block text-xs text-slate-500 truncate mt-0.5">
                                          {metaParts.join(' · ')}
                                        </span>
                                      );
                                    })()}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* 4. Date Selection — shown after doctor selected */}
                    {simpleSelectedDoctor && (
                      <div className="space-y-3 pt-3 border-t border-slate-100">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                            {copy.simpleBooking.selectDate}
                          </label>
                          <input
                            type="date"
                            aria-label="Choose custom date"
                            value={simpleBookingDate}
                            onChange={(e) => {
                              setSimpleBookingDate(e.target.value);
                              setSimpleSelectedSlot('');
                            }}
                            min={new Date().toISOString().split('T')[0]}
                            className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-500 font-mono shadow-2xs"
                          />
                        </div>

                        <div className="flex gap-2 overflow-x-auto pb-1.5 no-scrollbar">
                          {getAvailableDatesForDoctor(simpleSelectedDoctor.availableDays).map((dateStr) => {
                            const isSelected = simpleBookingDate === dateStr;
                            const dateObj = new Date(dateStr + 'T12:00:00');
                            const dayName = dateObj.toLocaleDateString(lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-US', { weekday: 'short' });
                            const dayNum = dateObj.getDate();
                            const monthName = dateObj.toLocaleDateString(lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-US', { month: 'short' });
                            return (
                              <button
                                key={dateStr}
                                type="button"
                                onClick={() => {
                                  setSimpleBookingDate(dateStr);
                                  setSimpleSelectedSlot('');
                                }}
                                className={`flex flex-col items-center justify-center px-3.5 py-2.5 rounded-xl border min-w-[4.75rem] transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-600 border-emerald-600 !text-white shadow-md shadow-emerald-600/20'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                                }`}
                              >
                                <span className={`text-xs font-bold uppercase ${isSelected ? '!text-emerald-100' : 'text-slate-400'}`}>
                                  {dayName}
                                </span>
                                <span className={`text-lg font-black leading-tight my-0.5 ${isSelected ? '!text-white' : 'text-slate-900'}`}>
                                  {dayNum}
                                </span>
                                <span className={`text-xs font-semibold uppercase ${isSelected ? '!text-emerald-100' : 'text-slate-500'}`}>
                                  {monthName}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {(() => {
                          if (!simpleBookingDate) return null;
                          const selectedDayName = getDayName(simpleBookingDate);
                          const isAvailable = !simpleSelectedDoctor.availableDays ||
                            simpleSelectedDoctor.availableDays.length === 0 ||
                            simpleSelectedDoctor.availableDays.includes(selectedDayName);
                          if (!isAvailable) {
                            return (
                              <p className="text-xs text-rose-600 font-bold">
                                Doctor is not available on this day. Available days: {simpleSelectedDoctor.availableDays?.join(', ')}
                              </p>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    )}

                    {/* 5. Time Slots — shown after date is selected */}
                    {simpleSelectedDoctor && simpleBookingDate && (
                      <div className="space-y-2.5 pt-3 border-t border-slate-100">
                        <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                          {copy.simpleBooking.selectTime}
                        </label>
                        {doctorsLoading ? (
                          <div className="flex items-center gap-2 py-2 text-sm text-slate-600 font-medium">
                            <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
                            <span>Checking available slots...</span>
                          </div>
                        ) : simpleSelectedDoctor.availability.length === 0 ? (
                          <p className="text-sm text-rose-600 font-semibold">{copy.simpleBooking.noSlots}</p>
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
                                return <p className="text-sm text-rose-600 font-semibold">No slots available for this day</p>;
                              }
                              return availableSlots.map((slot) => (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => setSimpleSelectedSlot(slot)}
                                  className={`px-3.5 py-2 rounded-xl border text-sm font-bold font-mono transition-all cursor-pointer ${
                                    simpleSelectedSlot === slot
                                      ? 'border-emerald-600 bg-emerald-600 !text-white shadow-sm shadow-emerald-600/20'
                                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400'
                                  }`}
                                >
                                  {slot}
                                </button>
                              ));
                            })()}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Live Review Summary Strip */}
                    {simpleSelectedDoctor && simpleBookingDate && simpleSelectedSlot && (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 block">
                            {copy.simpleBooking.summaryTitle}
                          </span>
                          <p className="text-sm font-bold text-slate-900">
                            {patientName || 'Patient'} · {simpleSelectedDoctor.name} ({formatBookingDate(simpleBookingDate, lang)} @ {simpleSelectedSlot})
                          </p>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800">
                          {selectedDepartmentLabel || simpleSelectedDoctor.department}
                        </span>
                      </div>
                    )}

                    {/* Book Button */}
                    <div className="pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={handleSimpleBook}
                        disabled={
                          isBooking ||
                          !isPatientInfoValid ||
                          !hasQuickSymptom ||
                          !simpleSelectedDoctorId ||
                          !isQuickDateValid ||
                          !simpleSelectedSlot
                        }
                        className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white font-bold text-base shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        {isBooking ? (
                          <>
                            <RefreshCw size={16} className="animate-spin !text-white" />
                            <span className="!text-white">{lang === 'hi' ? 'बुकिंग हो रही है...' : lang === 'mr' ? 'बुकिंग होत आहे...' : 'Booking...'}</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle className="h-4 w-4 !text-white" />
                            <span className="!text-white">{copy.simpleBooking.bookButton}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              </motion.div>
            )}

            {bookingMode === 'advanced' && (
              <motion.div
                key="advanced-booking"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
              >
                {/* --- ADVANCED AI BOOKING --- */}
                <article className="w-full rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 lg:p-8 shadow-[0_10px_32px_rgba(15,23,42,0.05)]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-6 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                        {copy.advancedBooking.sectionTitle}
                      </h3>
                      <p className="text-sm text-slate-500 font-medium mt-0.5">{copy.advancedBooking.sectionSubtitle}</p>
                    </div>
                    <span className="self-start sm:self-auto shrink-0 text-xs font-bold py-1 px-3 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {copy.booking.nlpBadge}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 w-full pt-6">
                    {/* Left: symptom form */}
                    <div className="lg:col-span-7">
                      <div className="space-y-5 text-left h-full">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              {copy.booking.patientName} *
                            </label>
                            <input
                              type="text"
                              value={patientName}
                              onChange={(e) => setPatientName(e.target.value.replace(/^\s+/, ''))}
                              placeholder={copy.booking.patientNamePlaceholder}
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-base font-medium text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 placeholder-slate-400 transition-all"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              {copy.booking.mobile} *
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
                                if (finalValue.length < 10) {
                                  setMobileError(copy.booking.mobileError10);
                                } else {
                                  setMobileError('');
                                }
                              }}
                              placeholder={copy.booking.mobilePlaceholder}
                              className={`w-full bg-white border ${mobileError ? 'border-rose-500 focus:border-rose-500' : 'border-slate-300 focus:border-indigo-500'} rounded-xl px-4 py-3 text-base font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 placeholder-slate-400 transition-all`}
                            />
                            {mobileError && (
                              <p className="text-xs text-rose-600 font-bold block mt-1">{mobileError}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              Gender
                            </label>
                            <select
                              value={patientGender}
                              onChange={(e: any) => setPatientGender(e.target.value)}
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-base font-medium text-slate-900 focus:outline-none focus:border-indigo-500 transition-all"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              Date of Birth
                            </label>
                            <input
                              type="date"
                              value={patientDob}
                              onChange={(e) => setPatientDob(e.target.value)}
                              max={new Date().toISOString().split('T')[0]}
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-base font-medium text-slate-900 focus:outline-none focus:border-indigo-500 font-mono transition-all"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              Email
                            </label>
                            <input
                              type="email"
                              value={patientEmail}
                              onChange={(e) => setPatientEmail(e.target.value)}
                              placeholder="name@domain.com"
                              className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-base font-medium text-slate-900 focus:outline-none focus:border-indigo-500 placeholder-slate-400 transition-all"
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                            {copy.booking.complaint} *
                          </label>
                          <div className="relative">
                            <textarea
                              rows={4}
                              value={symptomsInput}
                              onChange={(e) => setSymptomsInput(e.target.value)}
                              placeholder={copy.booking.complaintPlaceholder}
                              className="w-full bg-white border border-slate-300 rounded-2xl p-4 pr-12 text-base font-medium text-slate-900 focus:outline-none focus:border-indigo-500 placeholder-slate-400 leading-relaxed"
                            />

                            <button
                              type="button"
                              onClick={handleVoiceSymptomDictation}
                              className={`absolute bottom-3.5 right-3.5 h-9 w-9 rounded-full border flex items-center justify-center transition-colors shadow-xs cursor-pointer ${
                                isListening
                                  ? 'bg-rose-600 border-rose-600 !text-white animate-pulse'
                                  : 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100 text-indigo-600 hover:text-indigo-700'
                              }`}
                              title={isListening ? 'Stop voice input' : 'Speak symptoms'}
                              aria-label={isListening ? 'Stop voice input' : 'Dictate symptoms with microphone'}
                            >
                              <Mic className={`h-4 w-4 ${isListening ? '!text-white' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {/* Reminder Channel & Schedule */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              {copy.booking.alertChannel}
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(
                                [
                                  { value: 'WhatsApp', label: 'WhatsApp' },
                                  { value: 'SMS', label: 'SMS' },
                                  { value: 'Voice Call', label: 'Voice' },
                                ] as const
                              ).map((ch) => (
                                <button
                                  key={ch.value}
                                  type="button"
                                  onClick={() => setSelectedReminderChannel(ch.value)}
                                  className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                                    selectedReminderChannel === ch.value
                                      ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                      : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300'
                                  }`}
                                >
                                  {ch.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase font-bold text-slate-600 tracking-wider block">
                              {copy.booking.alertSchedule}
                            </label>
                            <select
                              value={selectedReminderSchedule}
                              onChange={(e) => setSelectedReminderSchedule(e.target.value)}
                              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                            >
                              {copy.schedules.map((sch) => (
                                <option key={sch.value} value={sch.value}>{sch.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={handleSymptomAnalyze}
                            disabled={isAnalyzing || !symptomsInput.trim()}
                            className="w-full h-12 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 !text-white transition-all font-bold text-base flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/20 disabled:opacity-50 disabled:pointer-events-none"
                          >
                            {isAnalyzing ? (
                              <>
                                <RefreshCw size={16} className="animate-spin !text-white" />
                                <span className="!text-white">{copy.booking.analyzeLoading}</span>
                              </>
                            ) : (
                              <>
                                <Sparkles size={16} className="!text-white" />
                                <span className="!text-white">{copy.booking.analyzeButton}</span>
                              </>
                            )}
                          </button>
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
                            className="h-full min-h-[420px] lg:min-h-full rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-8 flex flex-col items-center justify-center text-center space-y-4"
                          >
                            <div className="h-16 w-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-sm">
                              <Activity className="h-7 w-7" />
                            </div>
                            <div className="space-y-1.5">
                              <h4 className="text-base font-extrabold text-slate-900">{copy.booking.consoleIdleTitle}</h4>
                              <p className="text-sm text-slate-600 max-w-sm leading-relaxed">
                                {copy.booking.consoleIdleDesc}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600">Urgency Scoring</span>
                              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600">Specialist Match</span>
                              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600">Lab Upload</span>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 15 }}
                            className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 sm:p-6 shadow-sm space-y-5 text-left"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0 border border-indigo-200">
                                <Activity className="h-4 w-4 text-indigo-700" />
                              </div>
                              <div>
                                <h4 className="text-base font-extrabold text-slate-900">{copy.booking.assessmentTitle}</h4>
                                <p className="text-xs text-slate-600">{copy.booking.assessmentSubtitle}</p>
                              </div>
                            </div>

                            {/* Urgency Badge & Confidence */}
                            <div className="grid grid-cols-2 gap-3 text-left">
                              <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs">
                                <span className="text-xs uppercase text-slate-500 font-bold block mb-1">{copy.booking.triageLevel}</span>
                                <span className={`text-sm font-black tracking-wide uppercase ${
                                  analysisResult.urgency === 'Critical' ? 'text-rose-600' :
                                    analysisResult.urgency === 'High' ? 'text-amber-600' :
                                      analysisResult.urgency === 'Medium' ? 'text-cyan-700' : 'text-emerald-700'
                                } flex items-center gap-1.5`}>
                                  <span className={`h-2 w-2 rounded-full ${
                                    analysisResult.urgency === 'Critical' ? 'bg-rose-500 animate-ping' :
                                      analysisResult.urgency === 'High' ? 'bg-amber-500' :
                                        analysisResult.urgency === 'Medium' ? 'bg-cyan-500' : 'bg-emerald-500'
                                  }`} />
                                  {copy.status.urgency[analysisResult.urgency as 'Low' | 'Medium' | 'High' | 'Critical']}
                                </span>
                              </div>

                              <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-1.5">
                                <span className="text-xs uppercase text-slate-500 font-bold block">{copy.booking.aiMatchScore}</span>
                                {typeof analysisResult.confidenceScore === 'number' ? (
                                  <>
                                    <span className="text-sm font-black text-indigo-700 font-mono block">
                                      {analysisResult.confidenceScore}{copy.common.percent} {copy.booking.confidenceSuffix}
                                    </span>
                                    <div className="h-1.5 w-full rounded-full bg-indigo-100 overflow-hidden">
                                      <div
                                        className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                                        style={{ width: `${Math.min(100, Math.max(0, analysisResult.confidenceScore))}%` }}
                                      />
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-xs font-semibold text-slate-500 block">Assessed by clinical AI</span>
                                )}
                              </div>
                            </div>

                            {/* Mapped Department */}
                            <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1 shadow-2xs">
                              <span className="text-xs uppercase text-slate-500 font-bold block">{copy.booking.targetSpecialty}</span>
                              <p className="text-sm font-bold text-slate-900 leading-snug">
                                {analysisResult.specialty} ({analysisResult.department})
                              </p>
                              <p className="text-sm text-slate-600 leading-relaxed mt-1">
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
                                  <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 space-y-3 text-rose-900">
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
                                        className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-700 hover:bg-rose-100/50 transition-all shadow-2xs cursor-pointer"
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
                                        className="px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-bold text-rose-800 focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-2xs"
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
                                  <div className="flex items-center gap-2 text-sm text-slate-600 py-2">
                                    <RefreshCw className="h-4 w-4 animate-spin text-indigo-600" />
                                    Loading doctors...
                                  </div>
                                );
                              }

                              if (!matchedDoc || relatedDoctorsList.length === 0) {
                                return (
                                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3 text-amber-900">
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
                                        className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-800 hover:bg-amber-100/50 transition-all shadow-2xs cursor-pointer"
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
                                        className="px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-sm font-bold text-amber-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                                        value=""
                                      >
                                        <option value="" disabled>Select Specialization Manually</option>
                                        {apiDepartments.map((dept) => (
                                          <option key={dept.department_id} value={dept.department_id}>{dept.department_name}</option>
                                        ))}
                                      </select>
                                      {(activeGeneralTelHref || activeEmergencyTelHref) ? (
                                        <a
                                          href={activeGeneralTelHref || activeEmergencyTelHref}
                                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white text-sm font-bold transition-all shadow-2xs text-center inline-flex items-center justify-center gap-1.5"
                                        >
                                          <Phone className="h-4 w-4 !text-white" />
                                          <span className="!text-white">Contact Hospital Support</span>
                                        </a>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => scrollToSection('location')}
                                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white text-sm font-bold transition-all shadow-2xs text-center inline-flex items-center justify-center gap-1.5 cursor-pointer"
                                        >
                                          <MapPin className="h-4 w-4 !text-white" />
                                          <span className="!text-white">View Hospital Contact</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div className="space-y-4">
                                  {selectedDepartmentLabel && (
                                    <p className="text-xs font-bold text-indigo-800 uppercase tracking-wider">
                                      Showing Doctors for: {selectedDepartmentLabel}
                                    </p>
                                  )}
                                  <div>
                                    <label className="text-xs uppercase font-bold text-slate-600 block mb-1.5">
                                      {copy.booking.recommendedSpecialist} / Choose Doctor
                                    </label>
                                    <select
                                      value={selectedDoctorId}
                                      onChange={(e) => {
                                        setSelectedDoctorId(e.target.value);
                                      }}
                                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 font-bold mb-3 shadow-2xs transition-all"
                                    >
                                      {relatedDoctorsList.map(d => (
                                        <option key={d.id} value={d.id}>
                                          {d.name} ({d.specialty})
                                        </option>
                                      ))}
                                    </select>

                                    <div className="p-3.5 rounded-xl border border-indigo-200 bg-white flex items-center gap-3.5 shadow-2xs">
                                      {(!matchedDoc.avatar || brokenImages[matchedDoc.id]) ? (
                                        <div className="h-11 w-11 rounded-xl bg-indigo-100 border border-indigo-200 flex items-center justify-center shrink-0">
                                          <span className="text-indigo-700 font-bold text-sm">
                                            {matchedDoc.name.split(' ').map(n => n[0]).join('')}
                                          </span>
                                        </div>
                                      ) : (
                                        <img
                                          src={matchedDoc.avatar}
                                          alt={matchedDoc.name}
                                          onError={() => setBrokenImages(prev => ({ ...prev, [matchedDoc.id]: true }))}
                                          className="h-11 w-11 rounded-xl object-cover border border-indigo-200 shrink-0"
                                        />
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <span className="text-sm font-extrabold text-slate-900 block truncate">{matchedDoc.name}</span>
                                        <span className="text-xs text-indigo-700 block font-bold truncate">
                                          {matchedDoc.specialty}{matchedDoc.qualification ? ` · ${matchedDoc.qualification}` : ''}
                                        </span>
                                        {((typeof matchedDoc.rating === 'number' && matchedDoc.rating > 0) || matchedDoc.experience) && (
                                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-mono mt-0.5">
                                            <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                                            {[
                                              typeof matchedDoc.rating === 'number' && matchedDoc.rating > 0
                                                ? `${matchedDoc.rating.toFixed(1)} Rating`
                                                : '',
                                              matchedDoc.experience ? `${matchedDoc.experience} exp` : '',
                                            ]
                                              .filter(Boolean)
                                              .join(' · ')}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Date & Time Pickers */}
                                  <div className="space-y-4">
                                    <div>
                                      <span className="text-xs uppercase font-bold text-slate-600 block mb-2">{copy.booking.selectDate}</span>
                                      {(() => {
                                        const datesList = (analysisResult && analysisResult.available_slots && analysisResult.available_slots.length > 0)
                                          ? Array.from(new Set<string>(analysisResult.available_slots.map((s: any) => s.appointment_date)))
                                          : getAvailableDatesForDoctor(matchedDoc.availableDays);

                                        return (
                                          <div className="space-y-2">
                                            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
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
                                                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border min-w-[4.5rem] transition-all cursor-pointer ${
                                                      isSelected
                                                        ? 'bg-indigo-600 border-indigo-600 !text-white shadow-md shadow-indigo-600/20'
                                                        : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/30'
                                                    }`}
                                                  >
                                                    <span className={`text-xs font-bold uppercase ${isSelected ? '!text-indigo-100' : 'text-slate-400'}`}>
                                                      {dayName}
                                                    </span>
                                                    <span className={`text-lg font-black mt-0.5 leading-none ${isSelected ? '!text-white' : 'text-slate-900'}`}>
                                                      {dayNum}
                                                    </span>
                                                    <span className={`text-xs font-bold mt-0.5 uppercase ${isSelected ? '!text-indigo-100' : 'text-slate-500'}`}>
                                                      {monthName}
                                                    </span>
                                                  </button>
                                                );
                                              })}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-1">
                                              <span>Custom date:</span>
                                              <input
                                                type="date"
                                                value={bookingDate}
                                                onChange={(e) => setBookingDate(e.target.value)}
                                                min={new Date().toISOString().split('T')[0]}
                                                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-slate-800 outline-none focus:border-indigo-500 font-mono text-xs cursor-pointer"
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
                                            <p className="text-xs text-rose-600 font-bold mt-1">
                                              Doctor is not available on this day. Available days: {matchedDoc.availableDays?.join(', ')}
                                            </p>
                                          );
                                        }
                                        return null;
                                      })()}
                                    </div>

                                    <div>
                                      <span className="text-xs uppercase font-bold text-slate-600 block mb-1.5">{copy.booking.selectSlot}</span>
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
                                              className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-sm text-rose-600 font-bold"
                                            >
                                              <option>No slots available</option>
                                            </select>
                                          ) : (
                                            <select
                                              value={selectedSlot}
                                              onChange={(e) => setSelectedSlot(e.target.value)}
                                              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 font-mono font-bold"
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
                                              className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-sm text-rose-600 font-bold"
                                            >
                                              <option>No slots available</option>
                                            </select>
                                          ) : (
                                            <select
                                              value={selectedSlot}
                                              onChange={(e) => setSelectedSlot(e.target.value)}
                                              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-indigo-500 font-mono font-bold"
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
                                    <span className="text-xs uppercase font-bold text-slate-600 block mb-1">
                                      Upload Clinical Report / Labs (Optional)
                                    </span>
                                    <div className="relative">
                                      <label className="flex items-center justify-center gap-2 p-3.5 pr-10 rounded-xl border border-dashed border-indigo-300 bg-white hover:bg-indigo-50/40 cursor-pointer transition-all shadow-2xs">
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
                                        <div className="flex items-center gap-2 min-w-0">
                                          <div className="h-7 w-7 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0 border border-indigo-200">
                                            {fileName ? <FileText className="h-3.5 w-3.5 text-indigo-600" /> : <Upload className="h-3.5 w-3.5 text-indigo-600" />}
                                          </div>
                                          <span className="text-xs sm:text-sm font-bold text-slate-700 truncate">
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
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-rose-600 rounded-full hover:bg-slate-100 shrink-0 cursor-pointer"
                                          type="button"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Health insights list */}
                                  <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2 shadow-2xs">
                                    <span className="text-xs uppercase text-indigo-700 font-bold block tracking-wider">
                                      {copy.booking.insightsTitle}
                                    </span>
                                    <ul className="space-y-1.5">
                                      {analysisResult.insights.map((ins: any, idx: number) => (
                                        <li key={idx} className="text-sm text-slate-600 leading-relaxed flex items-start gap-1.5">
                                          <ChevronRight className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-1" />
                                          <span>{ins}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>

                                  <div className="flex gap-2">
                                    <button
                                      type="button"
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
                                      className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 !text-white font-bold text-sm cursor-pointer disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center transition-all shadow-sm shadow-emerald-600/20"
                                    >
                                      {isBooking ? (
                                        <>
                                          <RefreshCw size={16} className="animate-spin !text-white mr-2" />
                                          <span className="!text-white">{lang === 'hi' ? 'बुकिंग हो रही है...' : lang === 'mr' ? 'बुकिंग होत आहे...' : 'Booking...'}</span>
                                        </>
                                      ) : (
                                        <span className="!text-white">{copy.booking.lockAppointment}</span>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setAnalysisResult(null)}
                                      className="h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-semibold cursor-pointer transition-all"
                                    >
                                      {copy.booking.reset}
                                    </button>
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
        <section id="emergency" className="scroll-mt-24 text-left">
          <div className="rounded-3xl border border-rose-200/80 bg-white p-5 sm:p-7 shadow-[0_8px_28px_rgba(225,29,72,0.05)] space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="space-y-1">
                <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                  </div>
                  {copy.emergency.title}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  Live emergency numbers for <span className="text-slate-800 font-bold">{activeHospitalName}</span>
                  {selectedHospitalId ? ` (Hospital ID #${selectedHospitalId})` : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hospitals.length > 1 && hospitals.slice(0, 3).map((h) => {
                  const isActiveHosp = h.id === selectedHospitalId;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleSelectHospital(h.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        isActiveHosp
                          ? 'bg-rose-600 !text-white shadow-xs'
                          : 'border border-slate-200 bg-slate-50 hover:border-rose-300 text-slate-700'
                      }`}
                    >
                      <span className={isActiveHosp ? '!text-white' : ''}>{h.name}</span>
                    </button>
                  );
                })}
                <span className="text-xs font-bold py-1 px-3 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  {copy.emergency.sosBadge}
                </span>
              </div>
            </div>

            {(() => {
              const primarySpecialist = simpleSelectedDoctor ?? activeDoctors[0] ?? null;
              const doctorTelHref = primarySpecialist?.phone ? toTelHref(primarySpecialist.phone) : '';
              const emergencyCards = [
                {
                  name: `${activeHospitalName} Emergency`,
                  role: activeEmergencyPhone ? `${copy.emergency.roleEmergency} · ${activeEmergencyPhone}` : locationLabels.notListed,
                  href: activeEmergencyTelHref,
                  actionLabel: copy.emergency.call,
                  type: 'emergency' as const,
                },
                {
                  name: 'Reception & OPD Desk',
                  role: activeGeneralPhone ? `${locationLabels.phoneLabel} · ${activeGeneralPhone}` : locationLabels.notListed,
                  href: activeGeneralTelHref,
                  actionLabel: copy.emergency.call,
                  type: 'desk' as const,
                },
                primarySpecialist && primarySpecialist.phone
                  ? {
                      name: primarySpecialist.name,
                      role: `${primarySpecialist.specialty} · ${primarySpecialist.phone}`,
                      href: doctorTelHref,
                      actionLabel: copy.emergency.call,
                      type: 'doctor' as const,
                    }
                  : {
                      name: activeHospitalEmail ? 'Hospital Email Desk' : 'Campus Location',
                      role: activeHospitalEmail || activeHospitalAddress || locationLabels.notListed,
                      href: activeHospitalEmail ? `mailto:${activeHospitalEmail}` : '',
                      actionLabel: activeHospitalEmail ? 'Email' : 'Locate',
                      type: 'info' as const,
                    },
              ];

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {emergencyCards.map((c, i) => (
                    <div key={i} className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          c.type === 'emergency'
                            ? 'bg-rose-100/80 border border-rose-200 text-rose-600'
                            : c.type === 'doctor'
                              ? 'bg-indigo-100/80 border border-indigo-200 text-indigo-600'
                              : 'bg-emerald-100/80 border border-emerald-200 text-emerald-700'
                        }`}>
                          {c.type === 'emergency' ? (
                            <ShieldAlert className="h-5 w-5" />
                          ) : c.type === 'doctor' ? (
                            <Stethoscope className="h-5 w-5" />
                          ) : c.type === 'desk' ? (
                            <PhoneCall className="h-5 w-5" />
                          ) : (
                            <Mail className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-slate-900 block truncate">{c.name}</span>
                          <span className="text-xs text-slate-600 font-medium block truncate">{c.role}</span>
                        </div>
                      </div>
                      {c.href ? (
                        <a
                          href={c.href}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl !text-white text-xs font-bold transition-all shrink-0 shadow-xs ${
                            c.type === 'emergency'
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : c.type === 'doctor'
                                ? 'bg-indigo-600 hover:bg-indigo-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          <Phone className="h-3.5 w-3.5 !text-white" />
                          <span className="!text-white">{c.actionLabel}</span>
                        </a>
                      ) : c.type === 'info' ? (
                        <button
                          type="button"
                          onClick={() => scrollToSection('location')}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white text-xs font-bold transition-all shrink-0 shadow-xs cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5 !text-white" />
                          <span className="!text-white">{c.actionLabel}</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs font-semibold shrink-0">
                          Unavailable
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <p className="text-xs sm:text-sm text-rose-700 font-semibold">
                  {activeEmergencyPhone
                    ? `${copy.emergency.sosHint} (${activeHospitalName}: ${activeEmergencyPhone})`
                    : copy.emergency.sosHint}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowChatbot(true);
                  handleChatbotSend('EMERGENCY');
                }}
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 !text-white text-xs font-bold transition-all cursor-pointer shrink-0"
              >
                Open SOS Triage Chat
              </button>
            </div>
          </div>
        </section>

        {/* --- LIVE PORTAL CAPABILITIES & HOSPITAL COVERAGE --- */}
        <section id="trust" className="scroll-mt-24 text-left">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900">Hospital Care Capabilities</h3>
                  <p className="text-xs text-slate-500 font-medium">Live Directory Counts &amp; Portal Features</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  icon: <Hospital className="h-4 w-4" />,
                  title: 'Multi-Hospital Network',
                  stat: String(hospitals.length),
                  desc: `Select any campus to view live contacts, maps, and specialist schedules`,
                  color: 'indigo',
                },
                {
                  icon: <Stethoscope className="h-4 w-4" />,
                  title: 'Active Campus Specialists',
                  stat: String(hospitalDoctorsCount),
                  desc: `Available specialists loaded directly for ${activeHospitalName}`,
                  color: 'emerald',
                },
                {
                  icon: <Building2 className="h-4 w-4" />,
                  title: 'Medical Departments',
                  stat: String(apiDepartments.length),
                  desc: 'Clinical departments synced from the selected hospital record',
                  color: 'cyan',
                },
                {
                  icon: <Bell className="h-4 w-4" />,
                  title: 'Reminder Channels',
                  stat: '3 Modes',
                  desc: 'Choose WhatsApp, SMS, or Voice Call preference during booking',
                  color: 'amber',
                },
                {
                  icon: <Sparkles className="h-4 w-4" />,
                  title: 'AI Symptom Triage',
                  stat: 'Live API',
                  desc: 'Server-backed urgency scoring, department routing, and lab upload',
                  color: 'rose',
                },
                {
                  icon: <Phone className="h-4 w-4" />,
                  title: 'Campus Emergency & Map',
                  stat: activeEmergencyPhone ? 'Listed' : 'Directory',
                  desc: 'Hospital-specific helpline dialing, address details, and Google Maps directions',
                  color: 'violet',
                },
              ].map((item, i) => {
                const colorMap: Record<string, { bg: string; border: string; icon: string; stat: string }> = {
                  indigo: { bg: 'bg-indigo-50/70', border: 'border-indigo-200/70', icon: 'text-indigo-600', stat: 'text-indigo-700' },
                  emerald: { bg: 'bg-emerald-50/70', border: 'border-emerald-200/70', icon: 'text-emerald-600', stat: 'text-emerald-700' },
                  cyan: { bg: 'bg-cyan-50/70', border: 'border-cyan-200/70', icon: 'text-cyan-700', stat: 'text-cyan-800' },
                  amber: { bg: 'bg-amber-50/70', border: 'border-amber-200/70', icon: 'text-amber-700', stat: 'text-amber-800' },
                  rose: { bg: 'bg-rose-50/70', border: 'border-rose-200/70', icon: 'text-rose-600', stat: 'text-rose-700' },
                  violet: { bg: 'bg-violet-50/70', border: 'border-violet-200/70', icon: 'text-violet-600', stat: 'text-violet-700' },
                };
                const c = colorMap[item.color];
                return (
                  <div key={i} className={`p-4 sm:p-5 rounded-2xl border ${c.bg} ${c.border} space-y-2.5 hover:shadow-md transition-all`}>
                    <div className="flex items-center justify-between">
                      <div className="h-9 w-9 rounded-xl bg-white border border-slate-200/70 flex items-center justify-center shadow-2xs">
                        <span className={c.icon}>{item.icon}</span>
                      </div>
                      <span className={`text-xl font-black ${c.stat} font-mono`}>{item.stat}</span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* --- HOSPITAL LOCATION & CONTACT WITH INTERACTIVE MAP --- */}
        <section id="location" className="scroll-mt-24 text-left">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs space-y-5 relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 pb-3.5 gap-3">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                  <Map className="h-4 w-4 text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-slate-900">
                    {locationLabels.sectionTitle}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {locationLabels.sectionSubtitle}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hospitals.length > 1 && hospitals.map((h) => {
                  const isActiveLoc = h.id === selectedHospitalId;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleSelectHospital(h.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        isActiveLoc
                          ? 'bg-indigo-600 !text-white shadow-xs'
                          : 'border border-slate-200 bg-slate-50 hover:border-indigo-300 text-slate-700'
                      }`}
                    >
                      <span className={isActiveLoc ? '!text-white' : ''}>{h.name}</span>
                    </button>
                  );
                })}
                {activeHospitalTimings && (
                  <span className="text-xs font-bold py-1 px-3 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    {activeHospitalTimings}
                  </span>
                )}
              </div>
            </div>

            {hospitalDetailError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-900">{hospitalDetailError}</span>
                <button
                  type="button"
                  onClick={() => setHospitalRefreshKey((prev) => prev + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 !text-white font-bold cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3 !text-white" />
                  <span className="!text-white">Retry</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <Sparkles className="h-3 w-3" />
                        {activeHospital?.accreditation || locationLabels.badgeCampus}
                      </div>
                      {selectedHospitalId && (
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          Hospital ID #{selectedHospitalId}
                        </span>
                      )}
                      {activeHospital?.beds_count ? (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {activeHospital.beds_count} Beds
                        </span>
                      ) : null}
                    </div>
                    <h4 className="text-lg font-extrabold text-slate-900 leading-tight">
                      {activeHospitalName}
                    </h4>
                    {activeHospital?.tagline && (
                      <p className="text-xs text-slate-500 font-medium">{activeHospital.tagline}</p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="flex gap-3 items-start group">
                      <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-xs uppercase font-bold text-slate-400 block tracking-wider">
                          {locationLabels.addressLabel}
                        </span>
                        <p className={`text-sm font-semibold leading-relaxed ${activeHospitalAddress ? 'text-slate-800' : 'text-slate-400 italic'}`}>
                          {activeHospitalAddress || locationLabels.notListed}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3 items-start group">
                      <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                        <PhoneCall className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-xs uppercase font-bold text-slate-400 block tracking-wider">
                          {locationLabels.phoneLabel}
                        </span>
                        {activeGeneralPhone && activeGeneralTelHref ? (
                          <a href={activeGeneralTelHref} className="text-sm font-bold text-indigo-600 hover:text-indigo-700 hover:underline block leading-relaxed">
                            {activeGeneralPhone}
                          </a>
                        ) : (
                          <span className="text-sm font-medium text-slate-400 italic block leading-relaxed">
                            {locationLabels.notListed}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-3 items-start group">
                      <div className="h-9 w-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                        <Phone className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-xs uppercase font-bold text-rose-600 block tracking-wider">
                          {locationLabels.emergencyLabel}
                        </span>
                        {activeEmergencyPhone && activeEmergencyTelHref ? (
                          <a href={activeEmergencyTelHref} className="text-sm font-extrabold text-rose-600 hover:text-rose-700 hover:underline block leading-relaxed">
                            {activeEmergencyPhone}
                          </a>
                        ) : (
                          <span className="text-sm font-medium text-slate-400 italic block leading-relaxed">
                            {locationLabels.notListed}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-3 items-start group">
                      <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-xs uppercase font-bold text-slate-400 block tracking-wider">
                          {locationLabels.emailLabel}
                        </span>
                        {activeHospitalEmail ? (
                          <a href={`mailto:${activeHospitalEmail}`} className="text-sm font-bold text-slate-700 hover:text-indigo-600 transition-colors block leading-relaxed break-all">
                            {activeHospitalEmail}
                          </a>
                        ) : (
                          <span className="text-sm font-medium text-slate-400 italic block leading-relaxed">
                            {locationLabels.notListed}
                          </span>
                        )}
                      </div>
                    </div>

                    {(() => {
                      const rawSite = activeHospital?.website;
                      const safeHref = rawSite
                        ? /^https?:\/\//i.test(rawSite)
                          ? rawSite
                          : /^[\w.-]+\.[a-z]{2,}/i.test(rawSite)
                            ? `https://${rawSite}`
                            : null
                        : null;
                      if (!safeHref || !rawSite) return null;
                      return (
                        <div className="flex gap-3 items-start group">
                          <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                            <Globe className="h-4 w-4" />
                          </div>
                          <div className="space-y-0.5 min-w-0">
                            <span className="text-xs uppercase font-bold text-slate-400 block tracking-wider">
                              Official Website
                            </span>
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-bold text-indigo-600 hover:text-indigo-700 hover:underline block leading-relaxed break-all"
                            >
                              {rawSite}
                            </a>
                          </div>
                        </div>
                      );
                    })()}

                    {activeHospitalTimings && (
                      <div className="flex gap-3 items-start group">
                        <div className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                          <Clock className="h-4 w-4" />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <span className="text-xs uppercase font-bold text-slate-400 block tracking-wider">
                            {locationLabels.hoursLabel}
                          </span>
                          <p className="text-sm font-semibold text-slate-600 leading-relaxed">
                            {activeHospitalTimings}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {(mapLinks?.directionsUrl || activeGeneralTelHref) && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {mapLinks?.directionsUrl && (
                      <a
                        href={mapLinks.directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white text-sm font-bold transition-all shadow-sm shadow-indigo-600/20"
                      >
                        <Navigation className="h-4 w-4 !text-white shrink-0" />
                        <span className="!text-white">{locationLabels.btnDirections}</span>
                      </a>
                    )}
                    {activeGeneralTelHref && (
                      <a
                        href={activeGeneralTelHref}
                        className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 hover:border-indigo-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold transition-all"
                      >
                        <PhoneCall className="h-4 w-4 text-indigo-600 shrink-0" />
                        <span>{locationLabels.btnCallNow}</span>
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7 flex flex-col justify-end">
                {mapLinks?.embedUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm h-full min-h-[320px] lg:min-h-[390px] group">
                    <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md z-10 bg-slate-900/85 px-3 py-1.5 rounded-lg text-xs text-white font-semibold pointer-events-none flex items-center gap-1.5 shadow-md">
                      <Navigation className="h-3.5 w-3.5 text-cyan-300 animate-pulse shrink-0" />
                      <span className="!text-white truncate">
                        {[activeHospitalName, activeHospitalAddress].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    <iframe
                      key={`hospital-map-${activeHospital?.id ?? 'default'}-${mapLinks.embedUrl}`}
                      title={`${activeHospitalName} Location Map`}
                      src={mapLinks.embedUrl}
                      className="w-full h-full min-h-[320px] lg:min-h-[390px] border-0 transition-all duration-500"
                      allowFullScreen={true}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-8 min-h-[320px] lg:min-h-[390px] flex flex-col items-center justify-center text-center space-y-2">
                    <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-indigo-600 shadow-2xs">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-800">{locationLabels.mapEmptyTitle}</h4>
                    <p className="text-xs text-slate-500 max-w-sm leading-relaxed">{locationLabels.mapEmptyHint}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* --- FLOATING SCROLL TO TOP BUTTON --- */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            onClick={() => pageScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Scroll to top"
            className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-slate-200 bg-white/95 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 text-xs font-bold shadow-lg cursor-pointer transition-all"
          >
            <ArrowUp className="h-4 w-4" />
            <span className="hidden sm:inline">Top</span>
          </motion.button>
        )}
      </AnimatePresence>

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
              className="w-[calc(100vw-2.5rem)] sm:w-[370px] h-[min(480px,calc(100dvh-7rem))] rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-indigo-900/15 flex flex-col justify-between overflow-hidden text-left"
            >
              {/* Chatbot Header */}
              <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center relative shrink-0">
                    <Sparkles className="h-4 w-4 !text-white" />
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-indigo-600" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-bold !text-white truncate">
                      {copy.chat.botTitle}
                    </span>
                    <span className="text-xs !text-indigo-100 block font-medium truncate">{copy.chat.botSubtitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <LanguageDropdown lang={lang} onChange={changeLang} variant="dark" />
                  <button
                    type="button"
                    onClick={() => setShowChatbot(false)}
                    aria-label="Close chat"
                    className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center !text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4 !text-white" />
                  </button>
                </div>
              </div>

              {/* Chat logs */}
              <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-slate-50/80">
                {chatMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.sender === 'bot' ? 'justify-start' : 'justify-end'} text-left`}>
                    <div className={`px-3.5 py-2.5 rounded-2xl max-w-[85%] text-sm leading-relaxed ${
                      msg.sender === 'bot'
                        ? 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                        : 'bg-indigo-600 !text-white font-medium shadow-xs'
                    }`}>
                      <span className={msg.sender === 'user' ? '!text-white' : ''}>{msg.text}</span>
                      <span className={`text-xs block text-right mt-1 font-mono ${msg.sender === 'user' ? '!text-indigo-100' : 'text-slate-400'}`}>
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                ))}

                <div ref={chatEndRef} />
              </div>

              {/* Quick Preset Queries */}
              <div className="px-3 py-2 border-t border-slate-100 bg-white flex gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar">
                {(lang === 'hi'
                  ? [
                      'उपलब्ध डॉक्टर कौन हैं?',
                      'अस्पताल का समय और पता क्या है?',
                      'आपातकालीन हेल्पलाइन नंबर',
                      'अपॉइंटमेंट कैसे बुक करें?',
                    ]
                  : lang === 'mr'
                    ? [
                        'उपलब्ध डॉक्टर कोण आहेत?',
                        'रुग्णालयाची वेळ व पत्ता काय आहे?',
                        'आणीबाणी हेल्पलाइन क्रमांक',
                        'अपॉइंटमेंट कशी बुक करावी?',
                      ]
                    : [
                        'Which doctors are available?',
                        'Hospital timings & address',
                        'Emergency helpline (SOS)',
                        'How to reschedule or cancel?',
                      ]
                ).map((reply, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleChatbotSend(reply)}
                    className="inline-block px-3 py-1.5 rounded-xl border border-slate-200 hover:border-indigo-300 bg-slate-50 hover:bg-indigo-50 text-xs font-semibold text-slate-700 hover:text-indigo-700 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* Input text box */}
              <div className="p-3 border-t border-slate-100 bg-white flex gap-2">
                <input
                  type="text"
                  placeholder={copy.chat.inputPlaceholder}
                  value={chatbotInput}
                  onChange={(e) => setChatbotInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleChatbotSend('');
                  }}
                  className="flex-1 bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-all"
                />

                <button
                  type="button"
                  onClick={() => handleChatbotSend('')}
                  aria-label="Send message"
                  className="h-10 w-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 !text-white flex items-center justify-center transition-colors cursor-pointer shadow-sm shrink-0"
                >
                  <Send className="h-4 w-4 !text-white" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Bubble Button */}
        <motion.button
          type="button"
          onClick={() => setShowChatbot(prev => !prev)}
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.94 }}
          aria-label={showChatbot ? 'Close AI Assistant' : 'Open AI Assistant'}
          className="h-14 w-14 rounded-full bg-indigo-600 bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 hover:from-indigo-700 hover:to-cyan-600 flex items-center justify-center shadow-xl shadow-indigo-600/30 ring-4 ring-white relative cursor-pointer transition-all"
        >
          {showChatbot ? (
            <X className="h-5 w-5 !text-white transition-transform duration-200" />
          ) : (
            <MessageSquare className="h-5 w-5 !text-white" />
          )}
          <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-white" />
        </motion.button>
      </div>

      {/* --- FOOTER --- */}
      <footer className="relative z-10 shrink-0 border-t border-slate-200 bg-white mt-auto">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
          <span>&copy; {new Date().getFullYear()} NexaCare 360. All rights reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="#hospitals" onClick={(e) => { e.preventDefault(); scrollToSection('hospitals'); }} className="hover:text-indigo-600 transition-colors">Hospitals</a>
            <a href="#booking" onClick={(e) => { e.preventDefault(); scrollToSection('booking'); }} className="hover:text-indigo-600 transition-colors">Book Appointment</a>
            <a href="#emergency" onClick={(e) => { e.preventDefault(); scrollToSection('emergency'); }} className="hover:text-indigo-600 transition-colors">Emergency 24/7</a>
            <a href="#location" onClick={(e) => { e.preventDefault(); scrollToSection('location'); }} className="hover:text-indigo-600 transition-colors">Location</a>
            <span className="text-slate-300">|</span>
            <span className="text-indigo-700 font-semibold">AI-powered healthcare assistance</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
