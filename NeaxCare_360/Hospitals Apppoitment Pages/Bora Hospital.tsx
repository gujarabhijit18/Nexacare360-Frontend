import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
    AlertCircle,
    Award,
    CalendarCheck,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Globe,
    Info,
    Loader2,
    Mail,
    MapPin,
    Phone,
    PhoneCall,
    RefreshCw,
    Search,
    ShieldAlert,
    ShieldCheck,
    User,
    UserCheck,
    X,
} from 'lucide-react';

// ============================================================================
// 1. Hospital Isolation, API Config & Secure URL Constants (Hospital ID = 1)
// ============================================================================

/**
 * Fixed integer hospital_id = 1 for this hospital booking portal.
 * All hospital profile lookups, doctor fetches, and appointment bookings
 * are strictly scoped to hospital_id = 1.
 */
export const HOSPITAL_ID = 1 as const;

export const BORA_SECURE_PORTAL_KEY = 'bora-9f4c2a8e1d7b' as const;
export const BORA_HOSPITAL_BASE_URL = `/hospital/${BORA_SECURE_PORTAL_KEY}` as const;
export const BORA_HOSPITAL_BOOKING_URL = `/hospital/${BORA_SECURE_PORTAL_KEY}/book-appointment` as const;

const BORA_PAGE_TITLE = 'Bora Hospital — Book Appointment';
const BORA_FAVICON_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" fill="none">' +
    '<defs><mask id="boraFavMask"><rect width="56" height="56" fill="white"/>' +
    '<line x1="20" y1="44" x2="50" y2="14" stroke="black" stroke-width="4.4"/>' +
    '</mask></defs>' +
    '<path d="M2 18.5C13 15.5 21.5 19.5 26 28.5L22 30.2C18 24 11 21 2 19.8Z" fill="#e2be73"/>' +
    '<circle cx="36" cy="29" r="11.4" stroke="#e2be73" stroke-width="6" mask="url(#boraFavMask)"/>' +
    '</svg>';
const BORA_FAVICON_DATA_URL = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(BORA_FAVICON_SVG)}`;

let savedOriginalTitle: string | null = null;
let savedOriginalIcons: Array<{ el: HTMLLinkElement; href: string | null; type: string | null }> | null = null;
let createdBoraIconLink: HTMLLinkElement | null = null;

function applyBoraDocumentHead(): void {
    if (typeof document === 'undefined') return;
    if (savedOriginalTitle === null) {
        savedOriginalTitle = document.title;
    }
    document.title = BORA_PAGE_TITLE;

    const existingIcons = Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]')
    );
    if (savedOriginalIcons === null) {
        savedOriginalIcons = existingIcons.map((el) => ({
            el,
            href: el.getAttribute('href'),
            type: el.getAttribute('type'),
        }));
    }

    if (existingIcons.length > 0) {
        existingIcons.forEach((el) => {
            el.setAttribute('type', 'image/svg+xml');
            el.setAttribute('href', BORA_FAVICON_DATA_URL);
        });
    } else if (!createdBoraIconLink) {
        createdBoraIconLink = document.createElement('link');
        createdBoraIconLink.setAttribute('rel', 'icon');
        createdBoraIconLink.setAttribute('type', 'image/svg+xml');
        createdBoraIconLink.setAttribute('href', BORA_FAVICON_DATA_URL);
        document.head.appendChild(createdBoraIconLink);
    }
}

function restoreOriginalDocumentHead(): void {
    if (typeof document === 'undefined') return;
    document.title =
        savedOriginalTitle && savedOriginalTitle !== BORA_PAGE_TITLE
            ? savedOriginalTitle
            : 'NexaCare AI 360';
    savedOriginalTitle = null;

    if (savedOriginalIcons !== null) {
        savedOriginalIcons.forEach(({ el, href, type }) => {
            const restoredHref = href && href !== BORA_FAVICON_DATA_URL ? href : '/favicon.svg';
            el.setAttribute('href', restoredHref);
            el.setAttribute('type', type || 'image/svg+xml');
        });
        savedOriginalIcons = null;
    }
    if (createdBoraIconLink && createdBoraIconLink.parentNode) {
        createdBoraIconLink.parentNode.removeChild(createdBoraIconLink);
        createdBoraIconLink = null;
    }
}

// Apply Bora Hospital title & favicon immediately at module load when on the Bora URL
if (typeof window !== 'undefined' && window.location.pathname.includes(BORA_SECURE_PORTAL_KEY)) {
    applyBoraDocumentHead();
}

const PUBLIC_API_BASE_URL = 'https://api.nexacare360.com/api/v1';

async function fetchPublicApi(path: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        return await fetch(`${PUBLIC_API_BASE_URL}${path}`, {
            ...init,
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timer);
    }
}

// ============================================================================
// 2. Domain & API Schema Types
// ============================================================================

export interface PublicHospitalProfile {
    id: number;
    name: string;
    tagline?: string | null;
    description?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    phone?: string | null;
    emergency_phone?: string | null;
    email?: string | null;
    website?: string | null;
    timings?: string | null;
    accreditation?: string | null;
    beds_count?: number | null;
    logo_url?: string | null;
    departments: Array<{
        department_id: number;
        name: string;
    }>;
}

export interface PublicDoctorSlot {
    time24: string; // HH:MM:SS
    label: string; // e.g. 09:30 AM
    period: 'Morning' | 'Afternoon' | 'Evening';
    is_available: boolean;
    is_booked: boolean;
}

export interface PublicDoctorItem {
    id: number;
    hospital_id: number;
    hospital_name?: string | null;
    department_id: number;
    department_name: string;
    name: string;
    specialty: string;
    qualification?: string | null;
    experience_years?: number | null;
    rating?: number | null;
    consultation_fee?: number | null;
    working_days: number[]; // 0 = Sun .. 6 = Sat (empty when API does not restrict days)
    availability_slots: PublicDoctorSlot[];
}

export interface AppointmentBookingFormValues {
    patient_name: string;
    patient_mobile_number: string;
    age: string;
    doctor_id: string;
    department_id: string;
    appointment_date: string;
    appointment_time: string; // HH:MM:SS
    appointment_type: string;
    booking_source: string;
    symptoms: string;
    notes: string;
    consultation_type: string;
}

export interface PublicBookAppointmentPayload {
    patient_name: string;
    patient_mobile_number: string;
    age: number;
    doctor_id: number;
    department_id: number;
    appointment_date: string;
    appointment_time: string;
    appointment_type: string;
    booking_source: string;
    symptoms: string;
    notes: string;
    consultation_type: string;
    admission_status: string;
    admission_recommended: boolean;
    admission_reason: string;
    expected_los: number;
    recommended_ward: string;
    hospital_id: typeof HOSPITAL_ID;
}

export interface BookedAppointmentRecord {
    id: string;
    appointment_number?: string | null;
    token_number?: string | number | null;
    status: string;
    message?: string | null;
    hospital_id: number;
    hospital_name: string;
    doctor_id: number;
    doctor_name: string;
    department_id: number;
    department_name: string;
    payload: PublicBookAppointmentPayload;
    created_at: string;
}

type FormFieldKey = keyof AppointmentBookingFormValues;
type FormErrors = Partial<Record<FormFieldKey, string>>;

// ============================================================================
// 3. Date, Time & Formatting Utilities
// ============================================================================

function toIsoDate(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function addDaysIso(offsetDays: number): string {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return toIsoDate(d);
}

function parseIsoDateLocal(isoDate: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (
        dt.getFullYear() !== y ||
        dt.getMonth() !== m - 1 ||
        dt.getDate() !== d
    ) {
        return null;
    }
    return dt;
}

function formatReadableDate(isoDate: string): string {
    const dt = parseIsoDateLocal(isoDate);
    if (!dt) return isoDate;
    return dt.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

function formatShortChipDate(isoDate: string): {
    weekday: string;
    dayNum: string;
    month: string;
    isToday: boolean;
} {
    const dt = parseIsoDateLocal(isoDate);
    if (!dt) return { weekday: '', dayNum: isoDate, month: '', isToday: false };
    return {
        weekday: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
        dayNum: String(dt.getDate()).padStart(2, '0'),
        month: dt.toLocaleDateString('en-IN', { month: 'short' }),
        isToday: isoDate === toIsoDate(new Date()),
    };
}

function normalizeTimeTo24h(rawTime: string): string {
    const cleaned = rawTime.trim();
    const match = cleaned.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?Z?\s*(AM|PM)?$/i);
    if (!match) return cleaned;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const seconds = match[3] ? Number(match[3]) : 0;
    const meridian = match[4]?.toUpperCase();
    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function format24hTo12h(time24: string): string {
    const parts = time24.split(':');
    if (parts.length < 2) return time24;
    let hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return time24;
    const meridian = hours >= 12 ? 'PM' : 'AM';
    if (hours > 12) hours -= 12;
    if (hours === 0) hours = 12;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${meridian}`;
}

function getTimePeriod(time24: string): 'Morning' | 'Afternoon' | 'Evening' {
    const hour = Number(time24.split(':')[0] ?? 9);
    if (hour < 12) return 'Morning';
    if (hour < 16) return 'Afternoon';
    return 'Evening';
}

function getInitials(name: string): string {
    const cleaned = name.replace(/^dr\.?\s+/i, '').trim();
    if (!cleaned) return 'DR';
    const parts = cleaned.split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function verifySecurePortalAccess(): { authorized: boolean; reason?: string } {
    if (typeof window === 'undefined') return { authorized: true };
    const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    if (!pathname || pathname === '/') return { authorized: true };
    if (pathname.startsWith('/hospital/')) {
        const allowedPrefix = BORA_HOSPITAL_BASE_URL.toLowerCase();
        if (pathname === allowedPrefix || pathname.startsWith(`${allowedPrefix}/`)) {
            return { authorized: true };
        }
        return {
            authorized: false,
            reason: 'Invalid or unauthorized hospital portal link.',
        };
    }
    return { authorized: true };
}

// ============================================================================
// 4. Live Public API Response Parsers & Service Layer (No Dummy Data)
// ============================================================================

const DAY_NAME_TO_INDEX: Record<string, number> = {
    SUN: 0,
    SUNDAY: 0,
    MON: 1,
    MONDAY: 1,
    TUE: 2,
    TUESDAY: 2,
    WED: 3,
    WEDNESDAY: 3,
    THU: 4,
    THURSDAY: 4,
    FRI: 5,
    FRIDAY: 5,
    SAT: 6,
    SATURDAY: 6,
};

type JsonRecord = Record<string, unknown>;

function isJsonRecord(val: unknown): val is JsonRecord {
    return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function asString(val: unknown): string | null {
    return typeof val === 'string' && val.trim() ? val.trim() : null;
}

function parseWorkingDays(rawDoc: JsonRecord): number[] {
    const set = new Set<number>();

    if (Array.isArray(rawDoc.working_days)) {
        rawDoc.working_days.forEach((d: unknown) => {
            if (typeof d === 'number' && d >= 0 && d <= 6) {
                set.add(d);
            } else if (typeof d === 'string') {
                const mapped = DAY_NAME_TO_INDEX[d.trim().toUpperCase()];
                if (mapped !== undefined) set.add(mapped);
            }
        });
    }

    if (Array.isArray(rawDoc.weekly_schedule)) {
        rawDoc.weekly_schedule.forEach((entry: unknown) => {
            if (!isJsonRecord(entry)) return;
            if (entry.is_active === false) return;
            if (typeof entry.day_name === 'string') {
                const mapped = DAY_NAME_TO_INDEX[entry.day_name.trim().toUpperCase()];
                if (mapped !== undefined) set.add(mapped);
            } else if (typeof entry.day_of_week === 'number') {
                const dow = entry.day_of_week;
                if (dow >= 0 && dow <= 6) {
                    set.add((dow + 1) % 7);
                }
            }
        });
    }

    if (Array.isArray(rawDoc.available_days)) {
        rawDoc.available_days.forEach((d: unknown) => {
            if (typeof d === 'number' && d >= 0 && d <= 6) {
                set.add(d);
            } else if (typeof d === 'string') {
                const mapped = DAY_NAME_TO_INDEX[d.trim().toUpperCase()];
                if (mapped !== undefined) set.add(mapped);
            }
        });
    }

    return Array.from(set).sort((a, b) => a - b);
}

function getCurrentLocalTimeHHMM(): string {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

interface StoredBookedSlot {
    doctor_id: number;
    appointment_date: string;
    time24: string;
}

const BOOKED_SLOTS_STORAGE_KEY = `bora_booked_slots_h${HOSPITAL_ID}`;

function readStoredBookedSlots(): StoredBookedSlot[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = window.localStorage.getItem(BOOKED_SLOTS_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (item): item is StoredBookedSlot =>
                isJsonRecord(item) &&
                typeof item.doctor_id === 'number' &&
                typeof item.appointment_date === 'string' &&
                typeof item.time24 === 'string'
        );
    } catch {
        return [];
    }
}

function writeStoredBookedSlots(slots: StoredBookedSlot[]): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(BOOKED_SLOTS_STORAGE_KEY, JSON.stringify(slots));
    } catch {
        // Ignore storage quota errors
    }
}

const JS_DAY_TO_API_NAME = [
    'SUNDAY',
    'MONDAY',
    'TUESDAY',
    'WEDNESDAY',
    'THURSDAY',
    'FRIDAY',
    'SATURDAY',
] as const;

function parseDoctorSlots(rawDoc: JsonRecord, requestedDate?: string): PublicDoctorSlot[] {
    if (rawDoc.is_available_on_date === false) {
        return [];
    }

    const effectiveDate = requestedDate || toIsoDate(new Date());
    const dateObj = parseIsoDateLocal(effectiveDate);
    const workingDays = parseWorkingDays(rawDoc);
    if (dateObj && workingDays.length > 0 && !workingDays.includes(dateObj.getDay())) {
        return [];
    }

    const bookedTimeSet = new Set<string>();
    const addBookedIfSameDate = (rawTime: unknown, entryDate?: unknown) => {
        if (entryDate && effectiveDate && String(entryDate).split('T')[0] !== effectiveDate) {
            return;
        }
        const t24 = normalizeTimeTo24h(String(rawTime ?? '').trim());
        if (t24) bookedTimeSet.add(t24);
    };

    const rawBookedSlots = Array.isArray(rawDoc.booked_slots)
        ? rawDoc.booked_slots
        : Array.isArray(rawDoc.booked_times)
            ? rawDoc.booked_times
            : [];
    rawBookedSlots.forEach((b: unknown) => {
        if (typeof b === 'string') {
            addBookedIfSameDate(b);
        } else if (isJsonRecord(b)) {
            addBookedIfSameDate(
                b.time ?? b.slot ?? b.start_time ?? b.appointment_time,
                b.date ?? b.appointment_date
            );
        }
    });

    const rawAppts = Array.isArray(rawDoc.appointments)
        ? rawDoc.appointments
        : Array.isArray(rawDoc.booked_appointments)
            ? rawDoc.booked_appointments
            : [];
    rawAppts.forEach((a: unknown) => {
        if (!isJsonRecord(a)) return;
        const st = String(a.status ?? '').toLowerCase();
        if (st === 'cancelled') return;
        addBookedIfSameDate(
            a.appointment_time ?? a.time ?? a.slot,
            a.appointment_date ?? a.date
        );
    });

    const rawSlots = Array.isArray(rawDoc.availability_slots)
        ? rawDoc.availability_slots
        : Array.isArray(rawDoc.slots)
            ? rawDoc.slots
            : [];
    rawSlots.forEach((slot: unknown) => {
        if (!isJsonRecord(slot)) return;
        const slotDate = asString(slot.date ?? slot.appointment_date);
        if (slotDate && slotDate.split('T')[0] !== effectiveDate) return;
        const isSlotBooked = Boolean(slot.is_booked) || slot.is_available === false;
        if (isSlotBooked) {
            addBookedIfSameDate(slot.time ?? slot.slot ?? slot.start_time, slotDate ?? undefined);
        }
    });

    const seen = new Set<string>();
    const parsed: PublicDoctorSlot[] = [];

    // 1. Expand doctor's real API weekly_schedule for the selected weekday
    const weeklySchedule = Array.isArray(rawDoc.weekly_schedule) ? rawDoc.weekly_schedule : [];
    if (weeklySchedule.length > 0 && dateObj) {
        const jsDay = dateObj.getDay();
        const apiDayName = JS_DAY_TO_API_NAME[jsDay];
        const mondayZeroDay = (jsDay + 6) % 7;

        const matchingEntries = weeklySchedule.filter((entry: unknown) => {
            if (!isJsonRecord(entry)) return false;
            if (entry.is_active === false) return false;
            if (typeof entry.day_name === 'string' && entry.day_name.trim()) {
                return entry.day_name.trim().toUpperCase() === apiDayName;
            }
            if (typeof entry.day_of_week === 'number') {
                return entry.day_of_week === mondayZeroDay;
            }
            return false;
        });

        matchingEntries.forEach((entry) => {
            if (!isJsonRecord(entry)) return;
            const startRaw = asString(entry.start_time);
            const endRaw = asString(entry.end_time);
            if (!startRaw || !endRaw) return;

            const startParts = startRaw.split(':');
            const endParts = endRaw.split(':');
            let currentMin = parseInt(startParts[0], 10) * 60 + parseInt(startParts[1] || '0', 10);
            const endMin = parseInt(endParts[0], 10) * 60 + parseInt(endParts[1] || '0', 10);
            const duration = Math.max(5, Number(entry.slot_duration_minutes) || 30);
            if (!Number.isFinite(currentMin) || !Number.isFinite(endMin)) return;

            while (currentMin < endMin) {
                const h = Math.floor(currentMin / 60);
                const m = currentMin % 60;
                const time24 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
                if (!seen.has(time24)) {
                    seen.add(time24);
                    const isBooked = bookedTimeSet.has(time24);
                    parsed.push({
                        time24,
                        label: format24hTo12h(time24),
                        period: getTimePeriod(time24),
                        is_available: !isBooked,
                        is_booked: isBooked,
                    });
                }
                currentMin += duration;
            }
        });

        return parsed.sort((a, b) => a.time24.localeCompare(b.time24));
    }

    // 2. Otherwise use API availability_slots directly (no dummy/fake slots)
    rawSlots.forEach((slot: unknown) => {
        const slotRec = isJsonRecord(slot) ? slot : null;
        const rawTime =
            typeof slot === 'string'
                ? slot
                : String(slotRec?.time ?? slotRec?.slot ?? slotRec?.start_time ?? '').trim();
        if (!rawTime) return;
        const time24 = normalizeTimeTo24h(rawTime);
        if (!time24 || seen.has(time24)) return;
        seen.add(time24);

        const slotDate = slotRec ? asString(slotRec.date ?? slotRec.appointment_date) : null;
        const matchesRequestedDate =
            !slotDate || !effectiveDate || slotDate.split('T')[0] === effectiveDate;
        const isBooked =
            (slotRec ? Boolean(slotRec.is_booked) && matchesRequestedDate : false) ||
            bookedTimeSet.has(time24);
        const isAvailable =
            slotRec && slotRec.is_available !== undefined
                ? Boolean(slotRec.is_available) && !isBooked
                : !isBooked;

        parsed.push({
            time24,
            label: format24hTo12h(time24),
            period: getTimePeriod(time24),
            is_available: isAvailable,
            is_booked: isBooked,
        });
    });

    return parsed.sort((a, b) => a.time24.localeCompare(b.time24));
}

function asValidImageUrl(val: unknown): string | null {
    const s = asString(val);
    if (!s) return null;
    return /^(https?:\/\/|\/|data:image\/)/i.test(s) ? s : null;
}

function mapHospitalResponse(rawJson: unknown): PublicHospitalProfile {
    const root = isJsonRecord(rawJson) ? rawJson : {};
    const dataBlock = isJsonRecord(root.data) ? root.data : null;
    const candidate =
        (dataBlock && isJsonRecord(dataBlock.hospital) ? dataBlock.hospital : null) ??
        dataBlock ??
        (isJsonRecord(root.hospital) ? root.hospital : null) ??
        root;
    if (!isJsonRecord(candidate)) {
        throw new Error('Invalid hospital response received from server.');
    }

    const rawDepts = Array.isArray(candidate.departments) ? candidate.departments : [];
    const departments = rawDepts
        .map((d: unknown) => {
            const rec = isJsonRecord(d) ? d : {};
            return {
                department_id: Number(rec.department_id ?? rec.id ?? 0),
                name: String(rec.department_name ?? rec.name ?? '').trim(),
            };
        })
        .filter((d) => d.department_id > 0 && d.name);

    const accreditation =
        asString(candidate.accreditation) ??
        asString(candidate.hospital_type) ??
        (candidate.is_nabh_accredited === true ? 'NABH Accredited Hospital' : null);

    const resolvedName =
        asString(candidate.name) ??
        asString(candidate.hospital_name) ??
        asString(candidate.facility_name) ??
        asString(candidate.title) ??
        '';

    return {
        id: Number(candidate.id ?? candidate.hospital_id ?? HOSPITAL_ID),
        name: resolvedName,
        tagline: asString(candidate.tagline) ?? asString(candidate.subtitle),
        description: asString(candidate.description) ?? asString(candidate.about),
        address: asString(candidate.address) ?? asString(candidate.full_address),
        city: asString(candidate.city),
        state: asString(candidate.state),
        pincode: asString(candidate.pincode) ?? asString(candidate.postal_code),
        phone:
            asString(candidate.phone) ??
            asString(candidate.contact_number) ??
            asString(candidate.mobile_number),
        emergency_phone:
            asString(candidate.emergency_phone) ?? asString(candidate.emergency_contact),
        email: asString(candidate.email),
        website: asString(candidate.website),
        timings: asString(candidate.timings) ?? asString(candidate.opd_timings),
        accreditation,
        beds_count: typeof candidate.beds_count === 'number' ? candidate.beds_count : null,
        logo_url:
            asValidImageUrl(candidate.logo_url) ??
            asValidImageUrl(candidate.logo) ??
            asValidImageUrl(candidate.logo_path),
        departments,
    };
}

function mapDoctorsResponse(rawJson: unknown, requestedDate?: string): PublicDoctorItem[] {
    const root = isJsonRecord(rawJson) ? rawJson : {};
    const nestedData = isJsonRecord(root.data) ? root.data : null;
    const list: unknown[] = Array.isArray(root.data)
        ? root.data
        : nestedData && Array.isArray(nestedData.items)
            ? nestedData.items
            : Array.isArray(root.items)
                ? root.items
                : Array.isArray(rawJson)
                    ? rawJson
                    : [];

    return list
        .filter((item): item is JsonRecord => {
            if (!isJsonRecord(item)) return false;
            if (item.is_active === false || item.active === false) return false;
            if (item.hospital_id != null && Number(item.hospital_id) !== HOSPITAL_ID) return false;
            return true;
        })
        .map((doc) => {
            const fullName =
                asString(doc.name) ??
                ([asString(doc.first_name), asString(doc.last_name)].filter(Boolean).join(' ') ||
                    `Doctor #${String(doc.id ?? doc.doctor_id ?? '')}`);
            const formattedName = /^dr\.?\s/i.test(fullName) ? fullName : `Dr. ${fullName}`;

            const deptObj = isJsonRecord(doc.department) ? doc.department : null;
            const deptId = Number(doc.department_id ?? deptObj?.id ?? 0);
            const deptName = String(
                asString(doc.department_name) ??
                (typeof doc.department === 'string'
                    ? doc.department
                    : asString(deptObj?.name)) ??
                'General'
            ).trim();

            return {
                id: Number(doc.id ?? doc.doctor_id),
                hospital_id: Number(doc.hospital_id ?? HOSPITAL_ID),
                hospital_name: asString(doc.hospital_name),
                department_id: deptId,
                department_name: deptName,
                name: formattedName,
                specialty: String(
                    asString(doc.specialty) ?? asString(doc.specialization) ?? deptName
                ).trim(),
                qualification: asString(doc.qualification),
                experience_years:
                    typeof doc.experience_years === 'number'
                        ? doc.experience_years
                        : typeof doc.experience === 'number'
                            ? doc.experience
                            : null,
                rating: typeof doc.rating === 'number' ? doc.rating : null,
                consultation_fee:
                    typeof doc.consultation_fee === 'number'
                        ? doc.consultation_fee
                        : typeof doc.fee === 'number'
                            ? doc.fee
                            : null,
                working_days: parseWorkingDays(doc),
                availability_slots: parseDoctorSlots(doc, requestedDate),
            };
        });
}

async function extractApiError(response: Response, fallback: string): Promise<string> {
    try {
        const body: unknown = await response.json();
        if (isJsonRecord(body)) {
            if (typeof body.detail === 'string') return body.detail;
            if (Array.isArray(body.detail) && body.detail.length > 0) {
                return body.detail
                    .map((e: unknown) => {
                        const rec = isJsonRecord(e) ? e : {};
                        const loc = Array.isArray(rec.loc) ? String(rec.loc[rec.loc.length - 1]) : 'field';
                        return `${loc}: ${String(rec.msg ?? 'invalid')}`;
                    })
                    .join(', ');
            }
            if (typeof body.message === 'string' && body.message.trim()) return body.message;
        }
    } catch {
        // Fallback if non-JSON error body
    }
    return `${fallback} (HTTP ${response.status})`;
}

const publicHospitalApi = {
    /**
     * 1. GET /api/v1/public/hospitals/1
     */
    async getPublicHospital(hospitalId: number): Promise<PublicHospitalProfile> {
        const response = await fetchPublicApi(`/public/hospitals/${hospitalId}`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
            throw new Error(await extractApiError(response, 'Failed to fetch hospital profile'));
        }
        const json = await response.json();
        if (json?.success === false) {
            throw new Error(json?.message || 'Failed to fetch hospital profile');
        }
        return mapHospitalResponse(json);
    },

    /**
     * 2. GET /api/v1/public/doctors?hospital_id=1(&date=YYYY-MM-DD)
     */
    async listPublicDoctors(hospitalId: number, date?: string): Promise<PublicDoctorItem[]> {
        const params = new URLSearchParams({ hospital_id: String(hospitalId) });
        if (date) params.set('date', date);
        const response = await fetchPublicApi(`/public/doctors?${params.toString()}`, {
            method: 'GET',
            headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
            throw new Error(await extractApiError(response, 'Failed to fetch doctors'));
        }
        const json = await response.json();
        if (json?.success === false) {
            throw new Error(json?.message || 'Failed to fetch doctors');
        }
        return mapDoctorsResponse(json, date);
    },

    /**
     * 3. POST /api/v1/public/appointments/book
     */
    async bookAppointment(
        payload: PublicBookAppointmentPayload,
        hospitalName: string,
        doctorName: string,
        departmentName: string
    ): Promise<BookedAppointmentRecord> {
        const response = await fetchPublicApi('/public/appointments/book', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
            },
            body: JSON.stringify(payload),
        });

        const responseJson = (await response.json().catch(() => null)) as unknown;
        const rootJson = isJsonRecord(responseJson) ? responseJson : null;
        if (!response.ok || rootJson?.success === false) {
            const detailMsg =
                typeof rootJson?.detail === 'string'
                    ? rootJson.detail
                    : Array.isArray(rootJson?.detail)
                        ? rootJson.detail
                            .map((d: unknown) => (isJsonRecord(d) ? asString(d.msg) : null))
                            .filter(Boolean)
                            .join(', ')
                        : asString(rootJson?.message);
            throw new Error(detailMsg || `Failed to book appointment (HTTP ${response.status})`);
        }

        const data = isJsonRecord(rootJson?.data)
            ? rootJson.data
            : rootJson ?? {};
        return {
            id: String(data.id ?? data.appointment_id ?? data.appointment_number ?? Date.now()),
            appointment_number:
                asString(data.appointment_number) ?? asString(data.booking_reference),
            token_number:
                typeof data.token_number === 'string' || typeof data.token_number === 'number'
                    ? data.token_number
                    : typeof data.queue_token === 'string' || typeof data.queue_token === 'number'
                        ? data.queue_token
                        : null,
            status: String(data.status ?? data.appointment_status ?? 'Confirmed'),
            message: asString(rootJson?.message),
            hospital_id: Number(data.hospital_id ?? payload.hospital_id),
            hospital_name: hospitalName,
            doctor_id: Number(data.doctor_id ?? payload.doctor_id),
            doctor_name: doctorName,
            department_id: Number(data.department_id ?? payload.department_id),
            department_name: departmentName,
            payload,
            created_at: String(data.created_at ?? new Date().toISOString()),
        };
    },
};

// ============================================================================
// 5. Validation & Initial Form State (Mapped 1:1 to API Payload)
// ============================================================================

const APPOINTMENT_TYPES = [
    'OPD',
    'Consultation',
    'Follow-up',
    'IPD',
    'EMERGENCY',
] as const;

const CONSULTATION_TYPES = ['In-Person', 'Video', 'Phone'] as const;

const BOOKING_SOURCES = [
    { value: 'public', label: 'Online Website' },
    { value: 'walk_in', label: 'Hospital Walk-in' },
    { value: 'mobile', label: 'Mobile App' },
    { value: 'admin', label: 'Front Desk / Reception' },
] as const;

const INITIAL_FORM_VALUES: AppointmentBookingFormValues = {
    patient_name: '',
    patient_mobile_number: '',
    age: '',
    doctor_id: '',
    department_id: '',
    appointment_date: toIsoDate(new Date()),
    appointment_time: '',
    appointment_type: 'Consultation',
    booking_source: 'public',
    symptoms: '',
    notes: '',
    consultation_type: 'In-Person',
};

function validateBookingForm(values: AppointmentBookingFormValues): FormErrors {
    const errors: FormErrors = {};
    const todayStr = toIsoDate(new Date());

    if (!values.department_id || Number(values.department_id) <= 0) {
        errors.department_id = 'Please select a department.';
    }

    if (!values.doctor_id || Number(values.doctor_id) <= 0) {
        errors.doctor_id = 'Please select a doctor.';
    }

    if (!values.appointment_date) {
        errors.appointment_date = 'Please select an appointment date.';
    } else if (values.appointment_date < todayStr) {
        errors.appointment_date = 'Appointment date cannot be in the past.';
    }

    if (!values.appointment_time.trim()) {
        errors.appointment_time = 'Please select or enter an appointment time.';
    } else if (values.appointment_date === todayStr) {
        const selectedTime24 = normalizeTimeTo24h(values.appointment_time);
        if (selectedTime24 && selectedTime24.slice(0, 5) <= getCurrentLocalTimeHHMM()) {
            errors.appointment_time = 'Cannot select a past time slot for today.';
        }
    }

    const rawName = values.patient_name;
    const trimmedName = rawName.trim();
    if (!trimmedName) {
        errors.patient_name = 'Patient name is required.';
    } else if (rawName.startsWith(' ')) {
        errors.patient_name = 'Patient name cannot start with a space.';
    } else if (!/^[A-Za-z ]+$/.test(rawName)) {
        errors.patient_name = 'Patient name must contain letters and spaces only.';
    } else if (trimmedName.length < 2) {
        errors.patient_name = 'Please enter at least 2 characters.';
    }

    const mobile = values.patient_mobile_number.trim();
    if (!mobile) {
        errors.patient_mobile_number = 'Mobile number is required.';
    } else if (!/^\d{10}$/.test(mobile)) {
        errors.patient_mobile_number = 'Mobile number must be exactly 10 digits.';
    } else if (!/^[6-9]/.test(mobile)) {
        errors.patient_mobile_number = 'Mobile number must start with 6, 7, 8, or 9.';
    }

    const ageStr = values.age.trim();
    const ageNum = Number(ageStr);
    if (!ageStr) {
        errors.age = 'Age is required.';
    } else if (!/^\d+$/.test(ageStr) || !Number.isInteger(ageNum) || ageNum < 0 || ageNum > 120) {
        errors.age = 'Age must be a valid whole number between 0 and 120.';
    }

    if (!values.symptoms.trim()) {
        errors.symptoms = 'Please describe symptoms or reason for visit.';
    }

    return errors;
}

// ============================================================================
// 6. Visual & Animation Components
// ============================================================================

const EASE_CURVE = [0.22, 1, 0.36, 1] as const;

function BoraLogoMark({ className = 'h-8 w-auto' }: { className?: string }) {
    const maskId = React.useId();
    return (
        <svg
            viewBox="0 0 58 40"
            className={className}
            fill="none"
            aria-hidden="true"
        >
            <defs>
                <mask id={maskId}>
                    <rect width="58" height="40" fill="white" />
                    <line
                        x1="22"
                        y1="36"
                        x2="52"
                        y2="6"
                        stroke="black"
                        strokeWidth="3.8"
                    />
                </mask>
            </defs>
            {/* Sweeping left wing */}
            <path
                d="M3 12.5C13.5 8.5 22.5 11.5 26.8 20.5L23.2 22.2C19.6 16.5 12.2 14 3 12.5Z"
                fill="#f36d21"
            />
            {/* Split orange ring */}
            <circle
                cx="37"
                cy="21"
                r="10.8"
                stroke="#f36d21"
                strokeWidth="5.6"
                mask={`url(#${maskId})`}
            />
        </svg>
    );
}

function HospitalEmblem({ logoUrl, name }: { logoUrl?: string | null; name: string }) {
    return (
        <motion.div
            whileHover={{ scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-white text-[#f36d21] shadow-md"
        >
            {logoUrl ? (
                <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
            ) : (
                <BoraLogoMark className="h-9 w-11" />
            )}
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center">
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-white bg-[#2cb5b0]" />
            </span>
        </motion.div>
    );
}

function InteractiveSpotlightCard({
    isSelected,
    onClick,
    children,
    reduced,
}: {
    isSelected: boolean;
    onClick: () => void;
    children: React.ReactNode;
    reduced: boolean | null;
}) {
    const cardRef = useRef<HTMLButtonElement | null>(null);
    const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
        x: 0,
        y: 0,
        active: false,
    });

    const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
        if (reduced || !cardRef.current) return;
        const rect = cardRef.current.getBoundingClientRect();
        setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
    };

    return (
        <motion.button
            ref={cardRef}
            type="button"
            onMouseMove={handleMove}
            onMouseLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
            whileHover={reduced ? undefined : { y: -2 }}
            whileTap={reduced ? undefined : { scale: 0.99 }}
            onClick={onClick}
            className={`group relative overflow-hidden flex items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-200 ${isSelected
                ? 'border-[#2cb5b0] bg-[#2cb5b0]/8 ring-2 ring-[#2cb5b0]/25 shadow-sm dark:border-[#2cb5b0] dark:bg-[#2cb5b0]/15'
                : 'border-slate-200 bg-white hover:border-[#2cb5b0]/60 hover:shadow-sm dark:border-white/10 dark:bg-slate-900/70 dark:hover:border-[#2cb5b0]/50'
                }`}
        >
            {!reduced && spot.active && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-px opacity-80 transition-opacity duration-200"
                    style={{
                        background: `radial-gradient(240px circle at ${spot.x}px ${spot.y}px, rgba(44, 181, 176, 0.12), transparent 70%)`,
                    }}
                />
            )}
            {children}
        </motion.button>
    );
}

const INPUT_BASE_CLASS =
    'w-full min-h-[44px] rounded-xl border border-[#e2e8f0] dark:border-white/15 bg-[#f8fafc] dark:bg-slate-900 px-3.5 py-2.5 text-[14px] font-normal text-[#334155] dark:text-white placeholder:text-[#94a3b8] transition-all focus:border-[#2cb5b0] focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2cb5b0]/20 disabled:cursor-not-allowed disabled:opacity-60';
const ERROR_TEXT_CLASS =
    'mt-1.5 flex items-center gap-1.5 text-[12px] font-medium text-rose-600 dark:text-rose-400';

// ============================================================================
// 7. Main Bora Hospital Page Component (Live APIs, Hospital ID = 1 Only)
// ============================================================================

export function BoraHospitalPage() {
    const prefersReducedMotion = useReducedMotion();
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);

    const { scrollYProgress } = useScroll({ container: scrollContainerRef });
    const smoothScrollProgress = useSpring(scrollYProgress, {
        stiffness: 180,
        damping: 30,
        restDelta: 0.001,
    });

    const portalAccess = useMemo(() => verifySecurePortalAccess(), []);
    const [copiedUrl, setCopiedUrl] = useState(false);
    const [doctorSearch, setDoctorSearch] = useState('');

    // Live API State (Strictly Hospital ID = 1)
    const [hospital, setHospital] = useState<PublicHospitalProfile | null>(null);
    const [allDoctors, setAllDoctors] = useState<PublicDoctorItem[]>([]);
    const [initialLoading, setInitialLoading] = useState(true);
    const [slotsRefreshing, setSlotsRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    // Form & Submission State
    const [formValues, setFormValues] = useState<AppointmentBookingFormValues>(
        INITIAL_FORM_VALUES
    );
    const [errors, setErrors] = useState<FormErrors>({});
    const [touchedFields, setTouchedFields] = useState<Partial<Record<FormFieldKey, boolean>>>({});
    const [touchedSubmit, setTouchedSubmit] = useState(false);
    const [timeTick, setTimeTick] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    // Track booked slots & non-blocking success notice for the newly opened form
    const [persistedBookedSlots, setPersistedBookedSlots] = useState<StoredBookedSlot[]>(() =>
        readStoredBookedSlots()
    );
    const [lastBookedNotice, setLastBookedNotice] =
        useState<BookedAppointmentRecord | null>(null);

    const recordBookedSlot = useCallback(
        (doctorId: number, appointmentDate: string, rawTime: string) => {
            const time24 = normalizeTimeTo24h(rawTime);
            if (!doctorId || !appointmentDate || !time24) return;
            setPersistedBookedSlots((prev) => {
                const exists = prev.some(
                    (s) =>
                        s.doctor_id === doctorId &&
                        s.appointment_date === appointmentDate &&
                        s.time24 === time24
                );
                if (exists) return prev;
                const next = [...prev, { doctor_id: doctorId, appointment_date: appointmentDate, time24 }];
                writeStoredBookedSlots(next);
                return next;
            });
        },
        []
    );

    const scrollToTop = useCallback(() => {
        scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, []);

    const fetchInitialData = useCallback(async () => {
        setInitialLoading(true);
        setLoadError(null);
        try {
            const [hospitalRes, doctorsRes] = await Promise.allSettled([
                publicHospitalApi.getPublicHospital(HOSPITAL_ID),
                publicHospitalApi.listPublicDoctors(HOSPITAL_ID, INITIAL_FORM_VALUES.appointment_date),
            ]);

            if (hospitalRes.status === 'fulfilled') {
                setHospital(hospitalRes.value);
            }
            if (doctorsRes.status === 'fulfilled') {
                setAllDoctors(doctorsRes.value);
            }

            if (hospitalRes.status === 'rejected' && doctorsRes.status === 'rejected') {
                const err = hospitalRes.reason ?? doctorsRes.reason;
                setLoadError(
                    err instanceof Error
                        ? err.message
                        : 'Unable to load hospital profile and its doctors.'
                );
            } else if (hospitalRes.status === 'rejected') {
                const err = hospitalRes.reason;
                setLoadError(
                    err instanceof Error
                        ? err.message
                        : 'Unable to load hospital profile.'
                );
            } else if (doctorsRes.status === 'rejected') {
                const err = doctorsRes.reason;
                setLoadError(
                    err instanceof Error
                        ? err.message
                        : 'Unable to load doctors for this hospital.'
                );
            }
        } finally {
            setInitialLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!portalAccess.authorized) return;
        let active = true;
        Promise.allSettled([
            publicHospitalApi.getPublicHospital(HOSPITAL_ID),
            publicHospitalApi.listPublicDoctors(HOSPITAL_ID, INITIAL_FORM_VALUES.appointment_date),
        ])
            .then(([hospitalRes, doctorsRes]) => {
                if (!active) return;
                if (hospitalRes.status === 'fulfilled') {
                    setHospital(hospitalRes.value);
                }
                if (doctorsRes.status === 'fulfilled') {
                    setAllDoctors(doctorsRes.value);
                }

                if (hospitalRes.status === 'rejected' && doctorsRes.status === 'rejected') {
                    const err = hospitalRes.reason ?? doctorsRes.reason;
                    setLoadError(
                        err instanceof Error
                            ? err.message
                            : 'Unable to load hospital profile and its doctors.'
                    );
                } else if (hospitalRes.status === 'rejected') {
                    const err = hospitalRes.reason;
                    setLoadError(
                        err instanceof Error
                            ? err.message
                            : 'Unable to load hospital profile.'
                    );
                } else if (doctorsRes.status === 'rejected') {
                    const err = doctorsRes.reason;
                    setLoadError(
                        err instanceof Error
                            ? err.message
                            : 'Unable to load doctors for this hospital.'
                    );
                }
            })
            .finally(() => {
                if (active) setInitialLoading(false);
            });

        return () => {
            active = false;
        };
    }, [portalAccess.authorized]);

    // Keep current-time slot filtering accurate when today is selected
    useEffect(() => {
        const timer = window.setInterval(() => {
            setTimeTick((t) => t + 1);
        }, 30000);
        return () => window.clearInterval(timer);
    }, []);

    // Refresh live doctor slots whenever selected date or selected doctor changes
    useEffect(() => {
        if (!portalAccess.authorized || initialLoading) return;
        if (!formValues.appointment_date) return;

        let active = true;
        setSlotsRefreshing(true);
        publicHospitalApi
            .listPublicDoctors(HOSPITAL_ID, formValues.appointment_date)
            .then((list) => {
                if (!active) return;
                setAllDoctors(list);
            })
            .catch(() => {
                // Keep previously loaded doctors if date/doctor-filtered refresh fails transiently
            })
            .finally(() => {
                if (active) setSlotsRefreshing(false);
            });

        return () => {
            active = false;
        };
    }, [portalAccess.authorized, initialLoading, formValues.appointment_date, formValues.doctor_id]);

    // Build department list from real hospital profile + real doctors fetched for hospital_id=1
    const departments = useMemo(() => {
        const map = new Map<number, string>();
        hospital?.departments.forEach((d) => {
            if (d.department_id > 0 && d.name) map.set(d.department_id, d.name);
        });
        allDoctors.forEach((doc) => {
            if (doc.department_id > 0 && doc.department_name) {
                map.set(doc.department_id, doc.department_name);
            }
        });
        return Array.from(map.entries())
            .map(([department_id, name]) => ({ department_id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [hospital, allDoctors]);

    // Filtered doctors by selected department + search query
    const visibleDoctors = useMemo(() => {
        const q = doctorSearch.trim().toLowerCase();
        return allDoctors.filter((doc) => {
            const matchesDept =
                !formValues.department_id ||
                doc.department_id === Number(formValues.department_id);
            const matchesQuery =
                !q ||
                doc.name.toLowerCase().includes(q) ||
                doc.specialty.toLowerCase().includes(q) ||
                doc.department_name.toLowerCase().includes(q);
            return matchesDept && matchesQuery;
        });
    }, [allDoctors, formValues.department_id, doctorSearch]);

    const selectedDoctor = useMemo(
        () => allDoctors.find((d) => String(d.id) === formValues.doctor_id) ?? null,
        [allDoctors, formValues.doctor_id]
    );

    const selectedDepartmentName = useMemo(() => {
        if (!formValues.department_id) return '';
        return (
            departments.find((d) => String(d.department_id) === formValues.department_id)?.name ??
            selectedDoctor?.department_name ??
            ''
        );
    }, [departments, formValues.department_id, selectedDoctor]);

    // 14-day upcoming date strip driven by selected doctor's working_days (if API returned them)
    const upcomingDates = useMemo(() => {
        const list: Array<{ date: string; isWorking: boolean }> = [];
        const restrictedDays = selectedDoctor?.working_days ?? [];
        for (let i = 0; i < 14; i++) {
            const iso = addDaysIso(i);
            const dt = parseIsoDateLocal(iso);
            if (!dt) continue;
            const isWorking =
                restrictedDays.length === 0 || restrictedDays.includes(dt.getDay());
            list.push({ date: iso, isWorking });
        }
        return list;
    }, [selectedDoctor]);

    // Persisted bookings for the selected doctor on the selected date only
    const sessionBookedTimesForSelectedDate = useMemo(() => {
        if (!selectedDoctor || !formValues.appointment_date) return new Set<string>();
        const set = new Set<string>();
        persistedBookedSlots.forEach((b) => {
            if (
                b.doctor_id === selectedDoctor.id &&
                b.appointment_date === formValues.appointment_date
            ) {
                const t24 = normalizeTimeTo24h(b.time24);
                if (t24) set.add(t24);
            }
        });
        return set;
    }, [persistedBookedSlots, selectedDoctor, formValues.appointment_date]);

    // Visible slots: hide booked/unavailable slots for this date AND hide past slots when today is selected
    const visibleSlots = useMemo(() => {
        if (!selectedDoctor?.availability_slots?.length) return [];
        const isToday = formValues.appointment_date === toIsoDate(new Date());
        const currentHHMM = getCurrentLocalTimeHHMM();

        return selectedDoctor.availability_slots.filter((slot) => {
            if (!slot.is_available || slot.is_booked) return false;
            if (sessionBookedTimesForSelectedDate.has(slot.time24)) return false;
            if (isToday && slot.time24.slice(0, 5) <= currentHHMM) return false;
            return true;
        });
    }, [selectedDoctor, formValues.appointment_date, sessionBookedTimesForSelectedDate, timeTick]);

    // Clear selected appointment_time if it became booked or fell into the past
    useEffect(() => {
        if (!formValues.appointment_time || !selectedDoctor) return;
        const selectedTime24 = normalizeTimeTo24h(formValues.appointment_time);
        if (!selectedTime24) return;
        const isToday = formValues.appointment_date === toIsoDate(new Date());
        const isPastToday = isToday && selectedTime24.slice(0, 5) <= getCurrentLocalTimeHHMM();
        const apiSlot = selectedDoctor.availability_slots.find((s) => s.time24 === selectedTime24);
        const isApiBooked = apiSlot ? (!apiSlot.is_available || apiSlot.is_booked) : false;
        if (isPastToday || isApiBooked || sessionBookedTimesForSelectedDate.has(selectedTime24)) {
            setFormValues((prev) => ({ ...prev, appointment_time: '' }));
        }
    }, [
        formValues.appointment_time,
        formValues.appointment_date,
        selectedDoctor,
        sessionBookedTimesForSelectedDate,
        timeTick,
    ]);

    const openSlotsCount = visibleSlots.length;

    // Completion progress across the 4 core milestones (Patient, Medical, Doctor, Scheduling)
    const completionStats = useMemo(() => {
        const patientDone = Boolean(
            formValues.patient_name.trim().length >= 2 &&
            formValues.patient_mobile_number.trim().length >= 10 &&
            formValues.age.trim()
        );
        const medicalDone = Boolean(formValues.symptoms.trim());
        const doctorDone = Boolean(formValues.department_id && formValues.doctor_id);
        const scheduleDone = Boolean(formValues.appointment_date && formValues.appointment_time);
        const optionsDone = Boolean(formValues.appointment_type && formValues.consultation_type);
        const completedCount = [
            patientDone,
            medicalDone,
            doctorDone,
            scheduleDone,
        ].filter(Boolean).length;
        return {
            patientDone,
            medicalDone,
            doctorDone,
            scheduleDone,
            optionsDone,
            completedCount,
            percent: Math.round((completedCount / 4) * 100),
        };
    }, [formValues]);

    const updateField = useCallback(
        <K extends FormFieldKey>(key: K, value: AppointmentBookingFormValues[K]) => {
            setFormValues((prev) => {
                const next = { ...prev, [key]: value };
                if (touchedSubmit || touchedFields[key]) {
                    const nextErrors = validateBookingForm(next);
                    setErrors((prevErr) => ({ ...prevErr, [key]: nextErrors[key] }));
                }
                return next;
            });
            setSubmitError(null);
        },
        [touchedSubmit, touchedFields]
    );

    const handleFieldBlur = useCallback(
        (key: FormFieldKey) => {
            setTouchedFields((prev) => ({ ...prev, [key]: true }));
            const nextErrors = validateBookingForm(formValues);
            setErrors((prev) => ({ ...prev, [key]: nextErrors[key] }));
        },
        [formValues]
    );

    const handleDepartmentChange = (deptId: string) => {
        setFormValues((prev) => ({
            ...prev,
            department_id: deptId,
            doctor_id: '',
            appointment_time: '',
        }));
        setSubmitError(null);
        if (touchedSubmit) {
            setErrors((prev) => ({
                ...prev,
                department_id: undefined,
                doctor_id: undefined,
                appointment_time: undefined,
            }));
        }
    };

    const handleDoctorSelect = (doc: PublicDoctorItem) => {
        if (formValues.appointment_date) {
            setSlotsRefreshing(true);
        }
        setFormValues((prev) => ({
            ...prev,
            doctor_id: String(doc.id),
            department_id: doc.department_id > 0 ? String(doc.department_id) : prev.department_id,
            appointment_time: '',
        }));
        setSubmitError(null);
        if (touchedSubmit || touchedFields.doctor_id || touchedFields.department_id) {
            setErrors((prev) => ({
                ...prev,
                doctor_id: undefined,
                department_id: undefined,
                appointment_time: undefined,
            }));
        }
    };

    const handleDateChange = (isoDate: string) => {
        setSlotsRefreshing(Boolean(isoDate));
        setFormValues((prev) => ({
            ...prev,
            appointment_date: isoDate,
            appointment_time: '',
        }));
        setSubmitError(null);
        if (touchedSubmit) {
            setErrors((prev) => ({
                ...prev,
                appointment_date: undefined,
                appointment_time: undefined,
            }));
        }
    };

    const handleCopyUrl = useCallback(async () => {
        if (typeof window === 'undefined') return;
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedUrl(true);
            setTimeout(() => setCopiedUrl(false), 2000);
        } catch {
            setCopiedUrl(false);
        }
    }, []);

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setTouchedSubmit(true);
        setSubmitError(null);

        const validationErrors = validateBookingForm(formValues);
        setErrors(validationErrors);
        if (Object.keys(validationErrors).length > 0) {
            setTimeout(() => {
                const firstErr = document.querySelector('[data-field-error="true"]');
                if (firstErr) firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 60);
            return;
        }

        if (!selectedDoctor) {
            setSubmitError('Please select a doctor before confirming.');
            return;
        }

        const requestedTime24 = normalizeTimeTo24h(formValues.appointment_time);
        const matchedSlot = selectedDoctor.availability_slots.find(
            (s) => s.time24 === requestedTime24
        );
        if (
            (matchedSlot && (!matchedSlot.is_available || matchedSlot.is_booked)) ||
            sessionBookedTimesForSelectedDate.has(requestedTime24)
        ) {
            setErrors((prev) => ({
                ...prev,
                appointment_time: 'This time slot is already booked for the selected date.',
            }));
            setSubmitError('Selected time slot is already booked. Please choose another available slot.');
            return;
        }

        const payload: PublicBookAppointmentPayload = {
            patient_name: formValues.patient_name.trim(),
            patient_mobile_number: formValues.patient_mobile_number.trim(),
            age: Number(formValues.age),
            doctor_id: Number(formValues.doctor_id),
            department_id: Number(formValues.department_id),
            appointment_date: formValues.appointment_date,
            appointment_time: normalizeTimeTo24h(formValues.appointment_time),
            appointment_type: formValues.appointment_type.trim() || 'Consultation',
            booking_source: formValues.booking_source.trim() || 'public',
            symptoms: formValues.symptoms.trim(),
            notes: formValues.notes.trim(),
            consultation_type: formValues.consultation_type.trim() || 'In-Person',
            admission_status: 'Not Required',
            admission_recommended: false,
            admission_reason: '',
            expected_los: 0,
            recommended_ward: '',
            hospital_id: HOSPITAL_ID,
        };

        setIsSubmitting(true);
        try {
            const created = await publicHospitalApi.bookAppointment(
                payload,
                activeHospital.name,
                selectedDoctor.name,
                selectedDepartmentName || selectedDoctor.department_name
            );
            recordBookedSlot(
                payload.doctor_id,
                payload.appointment_date,
                payload.appointment_time
            );
            setLastBookedNotice(created);
            setFormValues({
                ...INITIAL_FORM_VALUES,
                appointment_date: toIsoDate(new Date()),
            });
            setDoctorSearch('');
            setTouchedSubmit(false);
            setTouchedFields({});
            setErrors({});
            setSubmitError(null);
            scrollToTop();
            // Re-sync doctor availability in the background for the fresh form
            void publicHospitalApi
                .listPublicDoctors(HOSPITAL_ID, toIsoDate(new Date()))
                .then((list) => setAllDoctors(list))
                .catch(() => { });
        } catch (err) {
            const msg =
                err instanceof Error ? err.message : 'Unable to book appointment. Please try again.';
            if (/already booked|slot.*(taken|unavailable|not available)|conflict|fully booked/i.test(msg)) {
                recordBookedSlot(payload.doctor_id, payload.appointment_date, payload.appointment_time);
                setFormValues((prev) => ({ ...prev, appointment_time: '' }));
            }
            setSubmitError(msg);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBookAnother = () => {
        setLastBookedNotice(null);
        setFormValues({
            ...INITIAL_FORM_VALUES,
            appointment_date: toIsoDate(new Date()),
        });
        setDoctorSearch('');
        setErrors({});
        setTouchedFields({});
        setTouchedSubmit(false);
        setSubmitError(null);
        scrollToTop();
    };

    const todayIso = toIsoDate(new Date());
    const maxBookDateIso = addDaysIso(30);
    const fetchedHospitalName = 'Bora Hospital';

    const activeHospital: PublicHospitalProfile = hospital
        ? { ...hospital, name: fetchedHospitalName }
        : {
            id: HOSPITAL_ID,
            name: fetchedHospitalName,
            departments: [],
        };

    useLayoutEffect(() => {
        applyBoraDocumentHead();
        return () => {
            // Keep Bora title/favicon during StrictMode re-mounts & refreshes on the Bora URL;
            // only restore when navigating away to another route.
            if (
                typeof window !== 'undefined' &&
                !window.location.pathname.includes(BORA_SECURE_PORTAL_KEY)
            ) {
                restoreOriginalDocumentHead();
            }
        };
    }, []);

    if (!portalAccess.authorized) {
        return (
            <div className="h-full min-h-0 w-full overflow-y-auto bg-slate-50 dark:bg-[#030712] flex items-center justify-center p-6">
                <div className="max-w-md w-full rounded-3xl border border-rose-200 dark:border-rose-500/30 bg-white dark:bg-[#0b0f19] p-6 sm:p-8 text-center shadow-xl">
                    <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-600" />
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                        Restricted Hospital Portal Link
                    </h1>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                        {portalAccess.reason}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div
            ref={scrollContainerRef}
            className="relative h-full min-h-0 w-full overflow-y-auto overflow-x-hidden bg-white text-[#2d3748] dark:bg-[#0b1118] dark:text-slate-100"
        >
            {/* Scroll Progress Indicator */}
            <motion.div
                style={{ scaleX: smoothScrollProgress }}
                className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-gradient-to-r from-[#ef5b11] to-[#2cb5b0]"
            />

            {/* Sticky Clean Hospital Header (Matching Bora Hospital Logo & Header) */}
            <header className="sticky top-0 z-30 border-b-2 border-[#67737e]/25 bg-[#f8f9fa]/95 backdrop-blur-md dark:border-white/10 dark:bg-[#0f1722]/95">
                <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2.5 px-4 py-3 sm:px-6 lg:px-10">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                        <BoraLogoMark className="h-8 sm:h-9 w-auto shrink-0" />
                        <span className="truncate text-[18px] sm:text-[22px] font-extrabold tracking-[0.02em] uppercase leading-none text-[#f36d21]">
                            BORA HOSPITAL
                        </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        {(activeHospital.emergency_phone || activeHospital.phone) && (
                            <a
                                href={`tel:${(activeHospital.emergency_phone || activeHospital.phone || '').replace(/\s+/g, '')}`}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-[#f8fafc] px-3 py-1.5 text-[13px] font-semibold text-[#2d3748] hover:border-[#2cb5b0] hover:text-[#2cb5b0] dark:border-white/15 dark:bg-slate-900 dark:text-slate-200 transition-colors"
                            >
                                <PhoneCall className="h-3.5 w-3.5 text-[#ef5b11]" />
                                <span className="hidden sm:inline">Call Hospital</span>
                            </a>
                        )}
                        <motion.button
                            type="button"
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                            onClick={() => void handleCopyUrl()}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-[#2d3748] hover:border-[#2cb5b0] hover:text-[#2cb5b0] dark:border-white/15 dark:bg-slate-900 dark:text-slate-200 transition-colors"
                        >
                            {copiedUrl ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-[#2cb5b0]" />
                                    <span className="hidden sm:inline">Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5 text-[#64748b]" />
                                    <span className="hidden sm:inline">Share Link</span>
                                </>
                            )}
                        </motion.button>
                    </div>
                </div>
            </header>

            {/* Slate Medical Hero Banner (Matching Website Contact / Appointment Banner) */}
            <section
                aria-label="Hospital Profile"
                className="relative overflow-hidden bg-gradient-to-r from-[#5e6a75] via-[#67737e] to-[#56626d] text-white"
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,rgba(44,181,176,0.22),transparent_55%)]"
                />
                <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-4">
                        <HospitalEmblem logoUrl={activeHospital.logo_url} name={activeHospital.name} />
                        <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)', color: '#ffffff' }}
                                    className="inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[12px] font-semibold backdrop-blur-sm"
                                >
                                    <ShieldCheck className="h-3.5 w-3.5 text-[#5eead4]" />
                                    {activeHospital.accreditation || 'Verified Hospital Portal'}
                                </span>
                            </div>
                            <h1
                                style={{ color: '#ffffff' }}
                                className="text-[26px] sm:text-[34px] font-bold leading-tight tracking-tight"
                            >
                                {activeHospital.name}
                            </h1>
                            <p
                                style={{ color: 'rgba(255, 255, 255, 0.9)' }}
                                className="text-[13px] sm:text-[14px] font-normal"
                            >
                                {activeHospital.tagline || 'Online Doctor Appointment Booking'}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Hospital Info 3-Column Strip (Matching Website Contact Info Bar) */}
            {(activeHospital.address ||
                activeHospital.phone ||
                activeHospital.email ||
                activeHospital.website ||
                activeHospital.timings) && (
                    <section className="border-b border-slate-100 bg-white dark:border-white/5 dark:bg-[#0f1722]">
                        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
                            <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200/90 bg-white shadow-sm sm:grid-cols-3 sm:divide-y-0 sm:divide-x dark:divide-white/10 dark:border-white/10 dark:bg-[#0b1118]">
                                {(activeHospital.address || activeHospital.city) && (
                                    <div className="flex flex-col items-center justify-center p-5 text-center">
                                        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#2cb5b0]/12 text-[#2cb5b0]">
                                            <MapPin className="h-5 w-5" />
                                        </div>
                                        <p className="text-[15px] font-bold text-[#2d3748] dark:text-white">
                                            Our Location
                                        </p>
                                        <p className="mt-1 text-[13px] font-normal leading-relaxed text-[#64748b] dark:text-slate-400">
                                            {[
                                                activeHospital.address,
                                                activeHospital.city,
                                                activeHospital.state,
                                                activeHospital.pincode,
                                            ]
                                                .filter(Boolean)
                                                .join(', ')}
                                        </p>
                                    </div>
                                )}
                                {(activeHospital.phone || activeHospital.emergency_phone) && (
                                    <div className="flex flex-col items-center justify-center p-5 text-center">
                                        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#2cb5b0]/12 text-[#2cb5b0]">
                                            <Phone className="h-5 w-5" />
                                        </div>
                                        <p className="text-[15px] font-bold text-[#2d3748] dark:text-white">
                                            Phone Number
                                        </p>
                                        {activeHospital.phone && (
                                            <p className="mt-1 text-[13px] font-medium text-[#2d3748] dark:text-slate-200">
                                                {activeHospital.phone}
                                            </p>
                                        )}
                                        {activeHospital.emergency_phone && (
                                            <p className="text-[12px] text-[#64748b] dark:text-slate-400">
                                                ER: {activeHospital.emergency_phone}
                                            </p>
                                        )}
                                    </div>
                                )}
                                {(activeHospital.email || activeHospital.website || activeHospital.timings) && (
                                    <div className="flex flex-col items-center justify-center p-5 text-center">
                                        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#2cb5b0]/12 text-[#2cb5b0]">
                                            {activeHospital.email ? (
                                                <Mail className="h-5 w-5" />
                                            ) : activeHospital.website ? (
                                                <Globe className="h-5 w-5" />
                                            ) : (
                                                <Clock className="h-5 w-5" />
                                            )}
                                        </div>
                                        <p className="text-[15px] font-bold text-[#2d3748] dark:text-white">
                                            {activeHospital.email
                                                ? 'Email Address'
                                                : activeHospital.website
                                                    ? 'Website'
                                                    : 'Timings'}
                                        </p>
                                        {activeHospital.email ? (
                                            <p className="mt-1 truncate max-w-full text-[13px] font-medium text-[#2d3748] dark:text-slate-200">
                                                {activeHospital.email}
                                            </p>
                                        ) : activeHospital.website ? (
                                            <a
                                                href={
                                                    /^https?:\/\//i.test(activeHospital.website)
                                                        ? activeHospital.website
                                                        : `https://${activeHospital.website}`
                                                }
                                                target="_blank"
                                                rel="noreferrer"
                                                className="mt-1 block truncate max-w-full text-[13px] font-medium text-[#2cb5b0] hover:underline"
                                            >
                                                {activeHospital.website}
                                            </a>
                                        ) : (
                                            <p className="mt-1 text-[13px] font-normal text-[#64748b] dark:text-slate-300">
                                                {activeHospital.timings}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>
                )}

            <main className="relative z-10 bg-gradient-to-b from-[#67737e]/95 via-[#5c6873] to-[#f8fafc] px-4 py-8 pb-32 sm:px-6 sm:py-10 lg:px-10 lg:pb-12 dark:from-[#0f1722] dark:via-[#0b1118] dark:to-[#0b1118]">
                <div className="mx-auto w-full max-w-[1440px] space-y-5 sm:space-y-6">
                    {loadError && (
                        <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800 shadow-sm dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
                        >
                            <div className="flex items-center gap-2">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                <span>{loadError}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => void fetchInitialData()}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-[12px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:text-rose-300"
                            >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Retry
                            </button>
                        </div>
                    )}

                    {/* ================================================================
              Success Banner (Non-blocking) + Fresh Live Booking Form
             ================================================================ */}
                    <AnimatePresence>
                        {lastBookedNotice && (
                            <motion.div
                                key={lastBookedNotice.id}
                                role="status"
                                aria-live="polite"
                                initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2cb5b0]/40 bg-white px-4 py-3.5 text-[#2d3748] shadow-md dark:border-[#2cb5b0]/40 dark:bg-[#0f1722] dark:text-slate-100"
                            >
                                <div className="flex items-start gap-3">
                                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#2cb5b0]" />
                                    <div className="space-y-0.5 text-[13px] sm:text-[14px]">
                                        <p className="font-bold text-[#2d3748] dark:text-white">
                                            Appointment Booked — {lastBookedNotice.payload.patient_name}
                                            {lastBookedNotice.appointment_number
                                                ? ` (${lastBookedNotice.appointment_number})`
                                                : ''}
                                            {lastBookedNotice.token_number != null
                                                ? ` • Token: ${lastBookedNotice.token_number}`
                                                : ''}
                                        </p>
                                        <p className="text-[#64748b] dark:text-slate-300">
                                            {lastBookedNotice.doctor_name} •{' '}
                                            {formatReadableDate(lastBookedNotice.payload.appointment_date)} at{' '}
                                            {format24hTo12h(lastBookedNotice.payload.appointment_time)} — Ready for new appointment below.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setLastBookedNotice(null)}
                                    aria-label="Dismiss confirmation message"
                                    className="rounded-lg p-1 text-[#64748b] hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* ==============================================================
                      Unified Full-Width Appointment Form (Website Card Theme)
                      ============================================================== */}
                    <motion.form
                        onSubmit={handleSubmit}
                        noValidate
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: EASE_CURVE }}
                        className="w-full rounded-xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/10 dark:border-white/10 dark:bg-[#0f1722] space-y-6 text-left"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-white/10">
                            <div>
                                <p className="text-[13px] font-semibold text-[#2cb5b0]">
                                    Get In Touch
                                </p>
                                <h2 className="mt-0.5 text-[24px] sm:text-[30px] font-bold leading-tight text-[#2d3748] dark:text-white">
                                    Book Your <span className="text-[#2cb5b0]">Appointment</span>
                                </h2>
                                <p className="mt-1 text-[13px] font-normal text-[#64748b] dark:text-slate-400">
                                    {activeHospital.name} • Direct Public Appointment Booking
                                </p>
                            </div>
                        </div>

                        {submitError && (
                            <motion.div
                                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                                animate={{ opacity: 1, y: 0 }}
                                role="alert"
                                className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-[13px] text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
                            >
                                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                                <div>
                                    <p className="font-semibold">Booking Failed</p>
                                    <p className="mt-0.5 text-[12px]">{submitError}</p>
                                </div>
                            </motion.div>
                        )}

                        {/* 1. Patient Information */}
                        <div id="bora-sec-patient" className="scroll-mt-28 space-y-3.5">
                            <span className="text-[15px] font-bold text-[#2d3748] dark:text-white flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2cb5b0]" />
                                Patient Information
                            </span>

                            <div className="space-y-1.5" data-field-error={Boolean(errors.patient_name)}>
                                <label
                                    htmlFor="bora-patient-name"
                                    className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                >
                                    Patient Name <span className="text-[#ef5b11]">*</span>
                                </label>
                                <div className="relative">
                                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                                    <input
                                        id="bora-patient-name"
                                        type="text"
                                        autoComplete="name"
                                        placeholder="Enter patient full name"
                                        value={formValues.patient_name}
                                        onChange={(e) => {
                                            const sanitized = e.target.value
                                                .replace(/[^A-Za-z ]/g, '')
                                                .replace(/^\s+/, '');
                                            updateField('patient_name', sanitized);
                                        }}
                                        onBlur={() => handleFieldBlur('patient_name')}
                                        className={`${INPUT_BASE_CLASS} pl-10`}
                                    />
                                </div>
                                {errors.patient_name && (
                                    <p className={ERROR_TEXT_CLASS}>
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                        {errors.patient_name}
                                    </p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div
                                    className="space-y-1.5"
                                    data-field-error={Boolean(errors.patient_mobile_number)}
                                >
                                    <label
                                        htmlFor="bora-mobile"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Mobile Number <span className="text-[#ef5b11]">*</span>
                                    </label>
                                    <input
                                        id="bora-mobile"
                                        type="tel"
                                        inputMode="numeric"
                                        maxLength={10}
                                        autoComplete="tel"
                                        placeholder="10-digit mobile number"
                                        value={formValues.patient_mobile_number}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            if (digits.length > 0 && !/^[6-9]/.test(digits[0])) return;
                                            updateField('patient_mobile_number', digits);
                                        }}
                                        onBlur={() => handleFieldBlur('patient_mobile_number')}
                                        className={`${INPUT_BASE_CLASS} font-mono`}
                                    />
                                    {errors.patient_mobile_number && (
                                        <p className={ERROR_TEXT_CLASS}>
                                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                            {errors.patient_mobile_number}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5" data-field-error={Boolean(errors.age)}>
                                    <label
                                        htmlFor="bora-age"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Age <span className="text-[#ef5b11]">*</span>
                                    </label>
                                    <input
                                        id="bora-age"
                                        type="number"
                                        inputMode="numeric"
                                        min={0}
                                        max={120}
                                        placeholder="0 - 120"
                                        value={formValues.age}
                                        onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                                            if (digits !== '' && Number(digits) > 120) return;
                                            updateField('age', digits);
                                        }}
                                        onBlur={() => handleFieldBlur('age')}
                                        className={INPUT_BASE_CLASS}
                                    />
                                    {errors.age && (
                                        <p className={ERROR_TEXT_CLASS}>
                                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                            {errors.age}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 2. Medical Information */}
                        <div
                            id="bora-sec-medical"
                            className="scroll-mt-28 space-y-3.5 border-t border-slate-100 pt-5 dark:border-white/10"
                        >
                            <span className="text-[15px] font-bold text-[#2d3748] dark:text-white flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2cb5b0]" />
                                Medical Information
                            </span>

                            <div className="space-y-1.5" data-field-error={Boolean(errors.symptoms)}>
                                <label
                                    htmlFor="bora-symptoms"
                                    className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                >
                                    Symptoms / Reason for Visit <span className="text-[#ef5b11]">*</span>
                                </label>
                                <textarea
                                    id="bora-symptoms"
                                    rows={3}
                                    placeholder="Describe symptoms or reason for appointment..."
                                    value={formValues.symptoms}
                                    onChange={(e) => updateField('symptoms', e.target.value)}
                                    className="w-full rounded-xl border border-[#e2e8f0] dark:border-white/15 bg-[#f8fafc] dark:bg-slate-900 p-3.5 text-[14px] font-normal text-[#334155] dark:text-white placeholder:text-[#94a3b8] resize-none focus:border-[#2cb5b0] focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2cb5b0]/20"
                                />
                                {errors.symptoms && (
                                    <p className={ERROR_TEXT_CLASS}>
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                        {errors.symptoms}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* 3. Doctor Selection */}
                        <div
                            id="bora-sec-doctor"
                            className="scroll-mt-28 space-y-3.5 border-t border-slate-100 pt-5 dark:border-white/10"
                        >
                            <span className="text-[15px] font-bold text-[#2d3748] dark:text-white flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2cb5b0]" />
                                Doctor Selection
                            </span>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="bora-hospital-id"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Hospital
                                    </label>
                                    <input
                                        id="bora-hospital-id"
                                        type="text"
                                        readOnly
                                        value={activeHospital.name}
                                        className={`${INPUT_BASE_CLASS} cursor-default font-semibold text-[#2d3748]`}
                                    />
                                </div>

                                <div className="space-y-1.5" data-field-error={Boolean(errors.department_id)}>
                                    <label
                                        htmlFor="bora-department"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Department <span className="text-[#ef5b11]">*</span>
                                    </label>
                                    <select
                                        id="bora-department"
                                        value={formValues.department_id}
                                        onChange={(e) => handleDepartmentChange(e.target.value)}
                                        className={INPUT_BASE_CLASS}
                                    >
                                        <option value="">Select department</option>
                                        {departments.map((dept) => (
                                            <option key={dept.department_id} value={String(dept.department_id)}>
                                                {dept.name}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.department_id && (
                                        <p className={ERROR_TEXT_CLASS}>
                                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                            {errors.department_id}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="bora-doctor-search"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Search Doctor
                                    </label>
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
                                        <input
                                            id="bora-doctor-search"
                                            type="search"
                                            value={doctorSearch}
                                            onChange={(e) => setDoctorSearch(e.target.value)}
                                            placeholder="Search by name or specialty..."
                                            className={`${INPUT_BASE_CLASS} pl-10 pr-9`}
                                        />
                                        {doctorSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setDoctorSearch('')}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#2d3748]"
                                                aria-label="Clear doctor filter"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-1.5" data-field-error={Boolean(errors.doctor_id)}>
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="bora-doctor"
                                            className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                        >
                                            Doctor <span className="text-[#ef5b11]">*</span>
                                        </label>
                                        <span className="text-[12px] font-medium text-[#64748b]">
                                            {visibleDoctors.length} available
                                        </span>
                                    </div>
                                    <select
                                        id="bora-doctor"
                                        value={formValues.doctor_id}
                                        onChange={(e) => {
                                            const found = allDoctors.find((d) => String(d.id) === e.target.value);
                                            if (found) handleDoctorSelect(found);
                                            else updateField('doctor_id', '');
                                        }}
                                        className={INPUT_BASE_CLASS}
                                    >
                                        <option value="">
                                            {visibleDoctors.length === 0
                                                ? 'No matching doctors found'
                                                : 'Select doctor'}
                                        </option>
                                        {visibleDoctors.map((doc) => (
                                            <option key={doc.id} value={String(doc.id)}>
                                                {doc.name} ({doc.specialty})
                                                {doc.consultation_fee != null ? ` — ₹${doc.consultation_fee}` : ''}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.doctor_id && (
                                        <p className={ERROR_TEXT_CLASS}>
                                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                            {errors.doctor_id}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Interactive Spotlight Doctor Cards */}
                            {initialLoading && allDoctors.length === 0 ? (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                                    {[0, 1].map((sk) => (
                                        <div
                                            key={sk}
                                            className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 animate-pulse dark:border-white/10 dark:bg-slate-900/40"
                                        >
                                            <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800" />
                                            <div className="flex-1 space-y-2">
                                                <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
                                                <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : visibleDoctors.length > 0 ? (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                                    {visibleDoctors.map((doc) => {
                                        const isSelected = formValues.doctor_id === String(doc.id);
                                        return (
                                            <InteractiveSpotlightCard
                                                key={doc.id}
                                                isSelected={isSelected}
                                                reduced={prefersReducedMotion}
                                                onClick={() => handleDoctorSelect(doc)}
                                            >
                                                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2cb5b0] to-[#1d8f8b] text-[14px] font-bold text-white shadow-sm">
                                                    {getInitials(doc.name)}
                                                    {isSelected && (
                                                        <motion.span
                                                            initial={prefersReducedMotion ? false : { scale: 0 }}
                                                            animate={{ scale: 1 }}
                                                            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#ef5b11] text-white ring-2 ring-white dark:ring-slate-900"
                                                        >
                                                            <Check className="h-3 w-3" />
                                                        </motion.span>
                                                    )}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <p className="truncate text-[15px] font-bold text-[#2d3748] dark:text-white">
                                                            {doc.name}
                                                        </p>
                                                        {doc.consultation_fee != null && (
                                                            <span className="shrink-0 rounded-lg bg-[#f8fafc] border border-slate-200 px-2 py-0.5 text-[12px] font-bold text-[#2d3748] dark:bg-white/10 dark:border-white/10 dark:text-white">
                                                                ₹{doc.consultation_fee}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="truncate text-[13px] font-semibold text-[#2cb5b0]">
                                                        {doc.specialty}
                                                    </p>
                                                    <p className="mt-1 truncate text-[12px] font-normal text-[#64748b] dark:text-slate-400">
                                                        {doc.department_name}
                                                        {doc.experience_years != null
                                                            ? ` • ${doc.experience_years} yrs exp`
                                                            : ''}
                                                        {doc.rating != null ? ` • ★ ${doc.rating}` : ''}
                                                    </p>
                                                </div>
                                            </InteractiveSpotlightCard>
                                        );
                                    })}
                                </div>
                            ) : null}

                            <AnimatePresence>
                                {selectedDoctor && selectedDoctor.qualification && (
                                    <motion.div
                                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2cb5b0]/30 bg-[#2cb5b0]/8 p-3.5 dark:border-[#2cb5b0]/30 dark:bg-[#2cb5b0]/10">
                                            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0f766e] dark:text-[#5eead4]">
                                                <Award className="h-4 w-4 text-[#2cb5b0]" />
                                                {selectedDoctor.qualification}
                                            </span>
                                            <span className="text-[12px] font-medium text-[#475569] dark:text-slate-300">
                                                {selectedDoctor.department_name}
                                            </span>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* 4. Scheduling (Date & Time Slot) */}
                        <div
                            id="bora-sec-schedule"
                            className="scroll-mt-28 space-y-4 border-t border-slate-100 pt-5 dark:border-white/10"
                        >
                            <span className="text-[15px] font-bold text-[#2d3748] dark:text-white flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2cb5b0]" />
                                Scheduling
                            </span>

                            <div className="space-y-3" data-field-error={Boolean(errors.appointment_date)}>
                                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:items-end">
                                    <div className="space-y-1.5">
                                        <label
                                            htmlFor="bora-date"
                                            className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                        >
                                            Appointment Date <span className="text-[#ef5b11]">*</span>
                                        </label>
                                        <input
                                            id="bora-date"
                                            type="date"
                                            min={todayIso}
                                            max={maxBookDateIso}
                                            value={formValues.appointment_date}
                                            onChange={(e) => handleDateChange(e.target.value)}
                                            className={INPUT_BASE_CLASS}
                                        />
                                    </div>
                                    <p className="text-[13px] font-normal text-[#64748b] dark:text-slate-400">
                                        Swipe or tap a date below to refresh live doctor slots.
                                    </p>
                                </div>
                                {errors.appointment_date && (
                                    <p className={ERROR_TEXT_CLASS}>
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                        {errors.appointment_date}
                                    </p>
                                )}

                                <div className="flex gap-2 overflow-x-auto pb-1.5 snap-x snap-mandatory no-scrollbar sm:grid sm:grid-cols-7 sm:overflow-visible">
                                    {upcomingDates.map((item) => {
                                        const { weekday, dayNum, month, isToday } = formatShortChipDate(item.date);
                                        const isSelected = formValues.appointment_date === item.date;
                                        return (
                                            <motion.button
                                                key={item.date}
                                                type="button"
                                                disabled={!item.isWorking}
                                                whileTap={
                                                    item.isWorking && !prefersReducedMotion ? { scale: 0.94 } : undefined
                                                }
                                                onClick={() => handleDateChange(item.date)}
                                                className={`flex min-w-[68px] shrink-0 snap-start flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-all sm:min-w-0 ${!item.isWorking
                                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-50 dark:border-white/5 dark:bg-slate-900/40 dark:text-slate-600'
                                                    : isSelected
                                                        ? 'border-[#2cb5b0] bg-[#2cb5b0] text-white shadow-md shadow-[#2cb5b0]/25'
                                                        : 'border-slate-200 bg-white text-[#2d3748] hover:border-[#2cb5b0] hover:bg-[#2cb5b0]/5 dark:border-white/10 dark:bg-slate-900 dark:text-slate-200'
                                                    }`}
                                            >
                                                <span className="text-[11px] font-semibold uppercase">
                                                    {isToday ? 'Today' : weekday}
                                                </span>
                                                <span className="mt-0.5 text-[16px] font-bold leading-none">
                                                    {dayNum}
                                                </span>
                                                <span className="mt-0.5 text-[11px] opacity-85">{month}</span>
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-2.5" data-field-error={Boolean(errors.appointment_time)}>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block">
                                        Time Slot <span className="text-[#ef5b11]">*</span>
                                    </label>
                                    {selectedDoctor && !slotsRefreshing && (
                                        <span className="rounded-full bg-[#2cb5b0]/12 px-2.5 py-0.5 text-[12px] font-semibold text-[#0f766e] dark:bg-[#2cb5b0]/20 dark:text-[#5eead4]">
                                            {openSlotsCount} Slots
                                        </span>
                                    )}
                                </div>

                                {slotsRefreshing ? (
                                    <div className="flex items-center gap-2 py-2 text-[13px] text-[#64748b]">
                                        <Loader2 className="h-4 w-4 animate-spin text-[#2cb5b0]" />
                                        Loading available slots...
                                    </div>
                                ) : !selectedDoctor ? (
                                    <p className="text-[13px] text-[#64748b] italic py-1">
                                        Select a doctor and date to view available slots.
                                    </p>
                                ) : visibleSlots.length > 0 ? (
                                    <div className="flex flex-wrap gap-2 max-h-72 overflow-y-auto p-0.5">
                                        {visibleSlots.map((slot) => {
                                            const isSelected = formValues.appointment_time === slot.time24;
                                            return (
                                                <button
                                                    key={slot.time24}
                                                    type="button"
                                                    onClick={() => updateField('appointment_time', slot.time24)}
                                                    className={`whitespace-nowrap px-3.5 py-2 rounded-xl border text-[13px] font-semibold font-mono transition-all ${isSelected
                                                        ? 'border-[#2cb5b0] bg-[#2cb5b0]/12 dark:bg-[#2cb5b0]/20 text-[#0f766e] dark:text-[#5eead4] ring-2 ring-[#2cb5b0]/25'
                                                        : 'border-slate-200 bg-[#f8fafc] dark:bg-[#0f172a] text-[#334155] dark:text-slate-300 dark:border-white/10 hover:border-[#2cb5b0]'
                                                        }`}
                                                >
                                                    {slot.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                        <Info className="mt-0.5 h-4 w-4 shrink-0" />
                                        <span>
                                            No available slots for this doctor on{' '}
                                            {formatReadableDate(formValues.appointment_date)}. Please select another date.
                                        </span>
                                    </div>
                                )}

                                {errors.appointment_time && (
                                    <p className={ERROR_TEXT_CLASS}>
                                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                        {errors.appointment_time}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* 5. Optional Details */}
                        <div
                            id="bora-sec-options"
                            className="scroll-mt-28 space-y-4 border-t border-slate-100 pt-5 dark:border-white/10"
                        >
                            <span className="text-[15px] font-bold text-[#2d3748] dark:text-white flex items-center gap-2">
                                <span className="h-2 w-2 rounded-full bg-[#2cb5b0]" />
                                Appointment Options
                            </span>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="bora-appt-type"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Appointment Type
                                    </label>
                                    <select
                                        id="bora-appt-type"
                                        value={formValues.appointment_type}
                                        onChange={(e) => updateField('appointment_type', e.target.value)}
                                        className={INPUT_BASE_CLASS}
                                    >
                                        {APPOINTMENT_TYPES.map((type) => (
                                            <option key={type} value={type}>
                                                {type}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="bora-consult-type"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Consultation Type
                                    </label>
                                    <select
                                        id="bora-consult-type"
                                        value={formValues.consultation_type}
                                        onChange={(e) => updateField('consultation_type', e.target.value)}
                                        className={INPUT_BASE_CLASS}
                                    >
                                        {CONSULTATION_TYPES.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="bora-booking-source"
                                        className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                    >
                                        Booking Source
                                    </label>
                                    <select
                                        id="bora-booking-source"
                                        value={formValues.booking_source}
                                        onChange={(e) => updateField('booking_source', e.target.value)}
                                        className={INPUT_BASE_CLASS}
                                    >
                                        {BOOKING_SOURCES.map((src) => (
                                            <option key={src.value} value={src.value}>
                                                {src.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="bora-notes"
                                    className="text-[13px] font-semibold text-[#475569] dark:text-slate-300 block"
                                >
                                    Notes (Optional)
                                </label>
                                <textarea
                                    id="bora-notes"
                                    rows={2}
                                    placeholder="Any additional notes for the doctor or desk..."
                                    value={formValues.notes}
                                    onChange={(e) => updateField('notes', e.target.value)}
                                    className="w-full rounded-xl border border-[#e2e8f0] dark:border-white/15 bg-[#f8fafc] dark:bg-slate-900 p-3.5 text-[14px] font-normal text-[#334155] dark:text-white placeholder:text-[#94a3b8] resize-none focus:border-[#2cb5b0] focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2cb5b0]/20"
                                />
                            </div>
                        </div>

                        {/* Form Actions (Matching Website Orange Submit Pill Button) */}
                        <div className="hidden lg:flex items-center gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
                            <motion.button
                                type="submit"
                                disabled={isSubmitting}
                                whileHover={prefersReducedMotion ? undefined : { y: -1 }}
                                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                                className="inline-flex min-h-[48px] min-w-[200px] items-center justify-center gap-2 rounded-full bg-[#ef5b11] hover:bg-[#d94d09] px-8 py-2.5 text-[15px] font-semibold text-white shadow-md shadow-[#ef5b11]/25 transition-all disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Booking Appointment...
                                    </>
                                ) : (
                                    <>
                                        <CalendarCheck className="h-4 w-4" />
                                        Submit Appointment
                                    </>
                                )}
                            </motion.button>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleBookAnother}
                                className="min-h-[48px] px-6 py-2.5 rounded-full border border-slate-200 hover:border-[#2cb5b0] hover:text-[#2cb5b0] dark:border-white/15 dark:hover:bg-white/5 text-[#475569] dark:text-slate-300 text-[14px] font-semibold transition-colors disabled:opacity-50"
                            >
                                Reset
                            </button>
                        </div>
                    </motion.form>
                </div>
            </main>

            {/* Website Teal Footer Strip */}
            <footer className="bg-[#2cb5b0]" style={{ color: '#ffffff' }}>
                <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-[13px] font-medium sm:px-6 lg:px-10">
                    <span style={{ color: '#ffffff' }}>Copyright © {new Date().getFullYear()} | {activeHospital.name}</span>
                    <span style={{ color: 'rgba(255, 255, 255, 0.92)' }}>Quality Healthcare &amp; Online Appointments</span>
                </div>
            </footer>

            {/* Mobile App Sticky Bottom Action Bar */}
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3.5 py-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden dark:border-white/10 dark:bg-[#0f1722]/95">
                <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-[#2d3748] dark:text-white">
                            {selectedDoctor ? selectedDoctor.name : activeHospital.name}
                        </p>
                        <p className="truncate text-[12px] text-[#64748b] dark:text-slate-400">
                            {formValues.appointment_date && formValues.appointment_time
                                ? `${formatReadableDate(formValues.appointment_date)} • ${format24hTo12h(
                                    formValues.appointment_time
                                )}`
                                : `${completionStats.percent}% completed`}
                        </p>
                    </div>

                    <motion.button
                        type="button"
                        disabled={isSubmitting}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        onClick={() => void handleSubmit()}
                        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#ef5b11] hover:bg-[#d94d09] px-5 py-2 text-[13px] sm:text-[14px] font-semibold text-white shadow-md shadow-[#ef5b11]/25 disabled:opacity-60"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Booking...
                            </>
                        ) : (
                            <>
                                <UserCheck className="h-4 w-4" />
                                Submit
                            </>
                        )}
                    </motion.button>
                </div>
            </div>
        </div>
    );
}

export default BoraHospitalPage;
