import type { Booking, FeedbackItem, GatewaySettings } from './types';

export const STORAGE_KEYS = {
  BOOKINGS: 'fgt_nsawam_bookings_v1',
  FEEDBACK: 'fgt_nsawam_feedback_v1',
  MASTER_TEMPLATE: 'fgt_nsawam_master_ticket_bg',
  SETTINGS: 'fgt_nsawam_settings_v2',
} as const;

export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/DCX23bdHrghJgEQaxRY9KC';
export const DEFAULT_PAYSTACK_PUBLIC_KEY = 'pk_live_061281017e8c9b227aabb92de26da8535f6415fe';
export const ENOCH_ADMIN_PIN = '4477';
export const STANDARD_SEAT_PRICE = 150;

// Use Vite's base URL so images also load on the GitHub Pages project path.
const BASE_URL = import.meta.env.BASE_URL;

export const NSAWAM_IMAGES = {
  heroTownship: `${BASE_URL}src/assets/images/nsawam_township_hero_1796735730367.jpg`,
  lorryStation: `${BASE_URL}src/assets/images/nsawam_lorry_station_1796735730085.jpg`,
  townCenter: `${BASE_URL}src/assets/images/nsawam_town_center_1796735731119.jpg`,
  hillsHighway: `${BASE_URL}src/assets/images/nsawam_hills_highway_1796735730960.jpg`,
} as const;

export const SAMPLE_TICKET: Booking = {
  ticketNumber: 'FGT-NSW-23-0001',
  name: 'Kwame Mensah (Sample)',
  phone: '0502013692',
  email: 'kwame@example.com',
  pickup: 'Oldsite Shuttle Terminal, Cape Coast',
  destination: 'Nsawam Station (Straight Car)',
  luggages: 1,
  seatTier: 'Standard Straight Seat',
  amountPaid: 150,
  uniqueCode: 'NSW|KWAME-MENSAH|GHS150|OLDSITE-TO-NSAWAM|LUG1|FGT-NSW-23-0001',
  createdAt: 'Sample Preview',
  customUploadedFile: null,
};

const DEFAULT_BOOKINGS: Booking[] = [
  {
    ticketNumber: 'FGT-NSW-23-1042',
    name: 'Abena Osei-Bonsu',
    phone: '0548123987',
    email: 'abena@example.com',
    pickup: 'Oldsite Shuttle Terminal, Cape Coast',
    destination: 'Nsawam Station (Straight Car)',
    luggages: 2,
    seatTier: 'Standard Straight Seat',
    amountPaid: 150,
    uniqueCode: 'NSW|ABENA-OSEI-BONSU|GHS150|OLDSITE-TO-NSAWAM|LUG2|FGT-NSW-23-1042',
    createdAt: '2026-12-08 09:30 AM',
    customUploadedFile: null,
  },
];

const DEFAULT_FEEDBACK: FeedbackItem[] = [
  {
    id: 1,
    name: 'Kojo Mensah',
    phone: '0559876543',
    message: 'Hello Enoch, I will be coming with 2 medium suitcases to Oldsite Shuttle Terminal by 9:30 AM.',
    date: 'Today, 10:15 AM',
  },
];

export function getBookings(): Booking[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(DEFAULT_BOOKINGS));
      return DEFAULT_BOOKINGS;
    }
    return JSON.parse(raw) as Booking[];
  } catch {
    return DEFAULT_BOOKINGS;
  }
}

export function saveBookings(list: Booking[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors so transaction completion still succeeds in memory
  }
}

export function getFeedbackList(): FeedbackItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!raw) {
      return DEFAULT_FEEDBACK;
    }
    return JSON.parse(raw) as FeedbackItem[];
  } catch {
    return DEFAULT_FEEDBACK;
  }
}

export function saveFeedbackList(list: FeedbackItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSettings(): GatewaySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) {
      const initial: GatewaySettings = {
        paystackKey: DEFAULT_PAYSTACK_PUBLIC_KEY,
        smsSenderId: 'FREEDOMGRP',
      };
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(initial));
      } catch {
        // Ignore storage write errors
      }
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<GatewaySettings>;
    const key =
      parsed.paystackKey &&
      parsed.paystackKey.startsWith('pk_') &&
      !parsed.paystackKey.includes('demo')
        ? parsed.paystackKey
        : DEFAULT_PAYSTACK_PUBLIC_KEY;
    return {
      paystackKey: key,
      smsSenderId: parsed.smsSenderId || 'FREEDOMGRP',
    };
  } catch {
    return {
      paystackKey: DEFAULT_PAYSTACK_PUBLIC_KEY,
      smsSenderId: 'FREEDOMGRP',
    };
  }
}

export function saveSettings(settings: GatewaySettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage write errors
  }
}

export function getMasterTemplate(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.MASTER_TEMPLATE);
  } catch {
    return null;
  }
}

export function saveMasterTemplate(dataUrl: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.MASTER_TEMPLATE, dataUrl);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearMasterTemplateStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.MASTER_TEMPLATE);
  } catch {
    // Ignore storage errors
  }
}
