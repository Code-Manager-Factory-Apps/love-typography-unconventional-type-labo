import { useSyncExternalStore } from 'react';
import type { DirectionMode, EngineId } from './storage';

export type Side = 'en' | 'ar';

const SIDE_KEY = 'typolab.side.v1';

function readStoredSide(): Side {
  try {
    if (typeof localStorage === 'undefined') return 'en';
    const raw = localStorage.getItem(SIDE_KEY);
    return raw === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

function applySideToDocument(side: Side): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.lang = side;
  document.documentElement.dataset.side = side;
}

let currentSide: Side = readStoredSide();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): Side {
  return currentSide;
}

export function getSide(): Side {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(SIDE_KEY);
      if (stored === 'ar' || stored === 'en') {
        currentSide = stored;
      }
    }
  } catch {
    // Ignore storage read errors and return cached side.
  }
  return currentSide;
}

export function setSide(side: Side): void {
  const next: Side = side === 'ar' ? 'ar' : 'en';
  currentSide = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SIDE_KEY, next);
    }
  } catch {
    // Ignore storage write errors so UI switching still works.
  }
  applySideToDocument(next);
  for (const listener of listeners) {
    listener();
  }
}

export function useSide(): Side {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isArabicText(text: string): boolean {
  return ARABIC_SCRIPT_RE.test(text);
}

// Arabic letters that join on the right (previous) but never on the left (next),
// plus standalone Hamza. Splitting after these preserves cursive ligatures.
const NON_JOINING_ARABIC = new Set([
  '\u0621', // ء Hamza
  '\u0622', // آ Alef with Madda
  '\u0623', // أ Alef with Hamza above
  '\u0624', // ؤ Waw with Hamza above
  '\u0625', // إ Alef with Hamza below
  '\u0627', // ا Alef
  '\u0629', // ة Teh Marbuta
  '\u062F', // د Dal
  '\u0630', // ذ Thal
  '\u0631', // ر Ra
  '\u0632', // ز Zay
  '\u0648', // و Waw
  '\u0649', // ى Alef Maksura
  '\u0671', // ٱ Alef Wasla
  '\u0688', // ڈ
  '\u0691', // ڑ
  '\u0698', // ژ
  '\u06C0', // ۀ
  '\u06D2', // ے
  '\u06D5', // ە
]);

const COMBINING_MARK_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\p{M}]/u;

/**
 * Segments text into sub-word runs that split after non-joining Arabic letters
 * and spaces while keeping harakat (diacritics) attached to their base letter.
 */
export function segmentArabicRuns(text: string): string[] {
  if (!text) return [];
  const chars = Array.from(text);
  const runs: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];

    if (COMBINING_MARK_RE.test(ch)) {
      if (current) {
        current += ch;
      } else if (runs.length > 0) {
        runs[runs.length - 1] += ch;
      } else {
        current = ch;
      }
      continue;
    }

    if (/\s/.test(ch)) {
      if (current) {
        runs.push(current);
        current = '';
      }
      // Group consecutive whitespace into a single run.
      let ws = ch;
      while (i + 1 < chars.length && /\s/.test(chars[i + 1])) {
        i += 1;
        ws += chars[i];
      }
      runs.push(ws);
      continue;
    }

    current += ch;
    // Attach any trailing harakat/combining marks to this base character before deciding to split.
    while (i + 1 < chars.length && COMBINING_MARK_RE.test(chars[i + 1])) {
      i += 1;
      current += chars[i];
    }

    if (NON_JOINING_ARABIC.has(ch)) {
      runs.push(current);
      current = '';
    }
  }

  if (current) {
    runs.push(current);
  }

  return runs;
}

export type UiCopy = {
  brand: string;
  nav: {
    learn: string;
    practise: string;
    research: string;
  };
  directions: Record<DirectionMode, string>;
  engines: Record<EngineId, string>;
};

export const UI_COPY: Record<Side, UiCopy> = {
  en: {
    brand: 'Love Typography',
    nav: {
      learn: 'Learn',
      practise: 'Practise',
      research: 'Research',
    },
    directions: {
      straight: 'Straight',
      angled: 'Angled',
      cascade: 'Cascade',
      vertical: 'Vertical',
      radial: 'Radial',
      mirror: 'Mirror',
      free: 'Free',
    },
    engines: {
      direction: 'Direction',
      wave: 'Baseline Wave',
      squeeze: 'Optical Squeeze',
      tower: 'Word Tower',
      cutup: 'Cut-up Grid',
      radial: 'Ring & Spiral',
      mirror: 'Mirror Axis',
      chaos: 'Chaos Seed',
      knockout: 'Knockout',
    },
  },
  ar: {
    brand: 'حب الخط',
    nav: {
      learn: 'تعلّم',
      practise: 'تمرّن',
      research: 'أبحاث',
    },
    directions: {
      straight: 'مستقيم',
      angled: 'مائل',
      cascade: 'متدرج',
      vertical: 'عمودي',
      radial: 'دائري',
      mirror: 'معكوس',
      free: 'حر',
    },
    engines: {
      direction: 'الاتجاه',
      wave: 'موجة السطر',
      squeeze: 'ضغط بصري',
      tower: 'برج الكلمات',
      cutup: 'شبكة مقطّعة',
      radial: 'حلقة ولولب',
      mirror: 'محور الانعكاس',
      chaos: 'بذرة العشوائية',
      knockout: 'تفريغ سلبي',
    },
  },
};
