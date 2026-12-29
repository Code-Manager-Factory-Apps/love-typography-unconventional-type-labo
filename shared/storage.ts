import { useSyncExternalStore } from 'react';
import { isArabicText, type Side } from './lang';

export type Level = 'Beginner' | 'Intermediate' | 'Expert';
export const LEVELS: readonly Level[] = ['Beginner', 'Intermediate', 'Expert'];

export type DirectionMode = 'straight' | 'angled' | 'cascade' | 'vertical' | 'radial' | 'mirror' | 'free';
export type EngineId = 'direction' | 'wave' | 'squeeze' | 'tower' | 'cutup' | 'radial' | 'mirror' | 'chaos' | 'knockout';
export type RadialMode = 'ring' | 'spiral' | 'arc';

export const DIRECTION_MODES: readonly DirectionMode[] = [
  'straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'free',
];

export const ENGINE_IDS: readonly Exclude<EngineId, 'direction'>[] = [
  'wave', 'squeeze', 'tower', 'cutup', 'radial', 'mirror', 'chaos', 'knockout',
];

const ALL_ENGINE_IDS = new Set<string>(['direction', ...ENGINE_IDS]);
const DIRECTION_MODE_SET = new Set<string>(DIRECTION_MODES);
const RADIAL_MODE_SET = new Set<string>(['ring', 'spiral', 'arc']);
const MIRROR_AXIS_SET = new Set<string>(['vertical', 'horizontal']);
const KNOCKOUT_STYLE_SET = new Set<string>(['ink', 'accent']);
const SIDE_SET = new Set<string>(['en', 'ar']);

export type ItemTransform = {
  dx?: number;
  dy?: number;
  angle?: number;
};

export type Design = {
  text: string;
  font: string;
  weight: number;
  size: number;
  tracking: number;
  leading: number;
  align: 'left' | 'center' | 'right';
  casing: 'none' | 'uppercase' | 'lowercase';
  guides: boolean;
  side?: Side;
  engine?: EngineId;
  direction?: DirectionMode;
  dialAngle?: number;
  angle?: number;
  offsetX?: number;
  offsetY?: number;
  waveAmplitude?: number;
  waveWavelength?: number;
  wavePhase?: number;
  squeezeMeasure?: number;
  towerWidth?: number;
  cutupCols?: number;
  cutupStep?: number;
  radialMode?: RadialMode;
  radialRadius?: number;
  spiralTurns?: number;
  arcSpan?: number;
  mirrorAxis?: 'vertical' | 'horizontal';
  mirrorOffset?: number;
  mirrorReverse?: boolean;
  chaosSeed?: number;
  chaosIntensity?: number;
  knockoutStyle?: 'ink' | 'accent';
  knockoutPadding?: number;
  presetId?: string;
  edition?: string;
  itemTransforms?: Record<string, ItemTransform>;
};

export type NormalizedDesign = Required<Omit<Design, 'presetId' | 'edition' | 'itemTransforms'>>
  & Pick<Design, 'presetId' | 'edition' | 'itemTransforms'>;

export type State = {
  version: 1;
  level: Level;
  results: Record<string, { drill: number; quiz: number }>;
  days: string[];
  boards: { id: string; design: Design }[];
};

export function isComplete(result?: State['results'][string]): boolean {
  return Boolean(result && result.drill > 0 && result.quiz > 0);
}

export type StorageAdapter = {
  read(): State;
  write(s: State): void;
  account(): Promise<null | { id: string; subscribed: boolean }>;
};

const KEY = 'typolab.v1';
export const MAX_STORAGE_BYTES = 1_048_576;
const MAX_IMPORT_BYTES = MAX_STORAGE_BYTES;
const LESSON_IDS = new Set([
  'anatomy', 'families', 'emphasis', 'spacing', 'hierarchy', 'alignment',
  'grids', 'optical', 'micro',
  'tilt-tension', 'measure-squeeze', 'wave-rhythm', 'radial-seal', 'mirror-balance',
]);

export function defaultState(): State {
  return { version: 1, level: 'Beginner', results: {}, days: [], boards: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const NUMERIC_DESIGN_BOUNDS = {
  dialAngle: [0, 360],
  angle: [-180, 180],
  offsetX: [-400, 400],
  offsetY: [-300, 300],
  waveAmplitude: [0, 120],
  waveWavelength: [80, 720],
  wavePhase: [0, 360],
  squeezeMeasure: [200, 700],
  towerWidth: [200, 700],
  cutupCols: [2, 6],
  cutupStep: [16, 120],
  radialRadius: [50, 220],
  spiralTurns: [1, 4],
  arcSpan: [45, 320],
  mirrorOffset: [-160, 160],
  chaosSeed: [0, 99999],
  chaosIntensity: [0, 1],
  knockoutPadding: [4, 48],
} as const;

type NumericDesignKey = keyof typeof NUMERIC_DESIGN_BOUNDS;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function validateOptionalNumber(
  source: Record<string, unknown>,
  target: Design,
  key: NumericDesignKey,
): void {
  const val = source[key];
  if (val === undefined) return;
  const [min, max] = NUMERIC_DESIGN_BOUNDS[key];
  if (typeof val !== 'number' || !Number.isFinite(val) || val < min || val > max) {
    throw new TypeError(`Invalid ${key} setting.`);
  }
  (target as Record<string, unknown>)[key] = val;
}

function validateOptionalEnum<T extends string>(
  source: Record<string, unknown>,
  target: Design,
  key: keyof Design,
  allowed: Set<string>,
): void {
  const val = source[key];
  if (val === undefined) return;
  if (typeof val !== 'string' || !allowed.has(val)) {
    throw new TypeError(`Invalid ${String(key)} setting.`);
  }
  (target as Record<string, unknown>)[key] = val as T;
}

function validateOptionalString(
  source: Record<string, unknown>,
  target: Design,
  key: 'presetId' | 'edition',
): void {
  const val = source[key];
  if (val === undefined) return;
  if (typeof val !== 'string' || val.length > 100) {
    throw new TypeError(`Invalid ${key} setting.`);
  }
  target[key] = val;
}

function validateDesign(value: unknown): Design {
  if (!isRecord(value)) throw new TypeError('Invalid board design.');
  const { text, font, weight, size, tracking, leading, align, casing, guides } = value;
  if (typeof text !== 'string' || text.length > 10_000) throw new TypeError('Design text must be 10,000 characters or fewer.');
  if (typeof font !== 'string' || font.length < 1 || font.length > 200 || /^data:/i.test(font)) {
    throw new TypeError('Invalid font reference. Font files cannot be stored in progress JSON.');
  }
  if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 100 || weight > 900) throw new TypeError('Invalid font weight.');
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 12 || size > 180) throw new TypeError('Invalid type size.');
  if (typeof tracking !== 'number' || !Number.isFinite(tracking) || tracking < -4 || tracking > 24) throw new TypeError('Invalid tracking.');
  if (typeof leading !== 'number' || !Number.isFinite(leading) || leading < 0.8 || leading > 2) throw new TypeError('Invalid leading.');
  if (align !== 'left' && align !== 'center' && align !== 'right') throw new TypeError('Invalid alignment.');
  if (casing !== 'none' && casing !== 'uppercase' && casing !== 'lowercase') throw new TypeError('Invalid casing.');
  if (typeof guides !== 'boolean') throw new TypeError('Invalid guide setting.');

  const result: Design = { text, font, weight, size, tracking, leading, align, casing, guides };

  validateOptionalEnum<Side>(value, result, 'side', SIDE_SET);
  validateOptionalEnum<EngineId>(value, result, 'engine', ALL_ENGINE_IDS);
  validateOptionalEnum<DirectionMode>(value, result, 'direction', DIRECTION_MODE_SET);
  validateOptionalEnum<RadialMode>(value, result, 'radialMode', RADIAL_MODE_SET);
  validateOptionalEnum<'vertical' | 'horizontal'>(value, result, 'mirrorAxis', MIRROR_AXIS_SET);
  validateOptionalEnum<'ink' | 'accent'>(value, result, 'knockoutStyle', KNOCKOUT_STYLE_SET);

  for (const key of Object.keys(NUMERIC_DESIGN_BOUNDS) as NumericDesignKey[]) {
    validateOptionalNumber(value, result, key);
  }

  if (value.mirrorReverse !== undefined) {
    if (typeof value.mirrorReverse !== 'boolean') throw new TypeError('Invalid mirrorReverse setting.');
    result.mirrorReverse = value.mirrorReverse;
  }

  validateOptionalString(value, result, 'presetId');
  validateOptionalString(value, result, 'edition');

  if (value.itemTransforms !== undefined) {
    if (!isRecord(value.itemTransforms)) {
      throw new TypeError('Invalid itemTransforms setting.');
    }
    const entries = Object.entries(value.itemTransforms);
    if (entries.length > 200) {
      throw new TypeError('Too many item transform overrides.');
    }
    const cleaned: Record<string, ItemTransform> = {};
    for (const [key, raw] of entries) {
      if (!key || key.length > 40 || !isRecord(raw)) {
        throw new TypeError('Invalid item transform entry.');
      }
      const next: ItemTransform = {};
      if (raw.dx !== undefined) {
        if (typeof raw.dx !== 'number' || !Number.isFinite(raw.dx) || raw.dx < -400 || raw.dx > 400) {
          throw new TypeError('Invalid item dx offset.');
        }
        next.dx = raw.dx;
      }
      if (raw.dy !== undefined) {
        if (typeof raw.dy !== 'number' || !Number.isFinite(raw.dy) || raw.dy < -300 || raw.dy > 300) {
          throw new TypeError('Invalid item dy offset.');
        }
        next.dy = raw.dy;
      }
      if (raw.angle !== undefined) {
        if (typeof raw.angle !== 'number' || !Number.isFinite(raw.angle) || raw.angle < -180 || raw.angle > 180) {
          throw new TypeError('Invalid item angle.');
        }
        next.angle = raw.angle;
      }
      if (next.dx !== undefined || next.dy !== undefined || next.angle !== undefined) {
        cleaned[key] = next;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      result.itemTransforms = cleaned;
    }
  }

  return result;
}

export function normalizeDesign(d: Design): NormalizedDesign {
  const num = (key: NumericDesignKey, fallback: number): number => {
    const [min, max] = NUMERIC_DESIGN_BOUNDS[key];
    const raw = d[key];
    return typeof raw === 'number' && Number.isFinite(raw) ? clamp(raw, min, max) : fallback;
  };
  const side: Side = d.side ?? (isArabicText(d.text) ? 'ar' : 'en');
  return {
    text: d.text,
    font: d.font,
    weight: clamp(d.weight, 100, 900),
    size: clamp(d.size, 12, 180),
    tracking: clamp(d.tracking, -4, 24),
    leading: clamp(d.leading, 0.8, 2),
    align: d.align,
    casing: d.casing,
    guides: d.guides,
    side,
    engine: d.engine ?? 'direction',
    direction: d.direction ?? 'straight',
    dialAngle: num('dialAngle', 0),
    angle: num('angle', 0),
    offsetX: num('offsetX', 0),
    offsetY: num('offsetY', 0),
    waveAmplitude: num('waveAmplitude', 36),
    waveWavelength: num('waveWavelength', 280),
    wavePhase: num('wavePhase', 0),
    squeezeMeasure: num('squeezeMeasure', 520),
    towerWidth: num('towerWidth', 520),
    cutupCols: num('cutupCols', 3),
    cutupStep: num('cutupStep', 48),
    radialMode: d.radialMode ?? 'ring',
    radialRadius: num('radialRadius', 140),
    spiralTurns: num('spiralTurns', 2),
    arcSpan: num('arcSpan', 180),
    mirrorAxis: d.mirrorAxis ?? 'vertical',
    mirrorOffset: num('mirrorOffset', 0),
    mirrorReverse: d.mirrorReverse ?? true,
    chaosSeed: num('chaosSeed', 42),
    chaosIntensity: num('chaosIntensity', 0.6),
    knockoutStyle: d.knockoutStyle ?? 'ink',
    knockoutPadding: num('knockoutPadding', 18),
    ...(d.presetId !== undefined ? { presetId: d.presetId } : {}),
    ...(d.edition !== undefined ? { edition: d.edition } : {}),
    ...(d.itemTransforms !== undefined ? { itemTransforms: d.itemTransforms } : {}),
  };
}

function validateState(value: unknown): State {
  if (!isRecord(value) || value.version !== 1 || !LEVELS.includes(value.level as Level)) {
    throw new TypeError('Unsupported or malformed TypoLab progress file.');
  }
  if (!isRecord(value.results)) throw new TypeError('Invalid lesson results.');
  const results: State['results'] = {};
  for (const [id, score] of Object.entries(value.results)) {
    if (!LESSON_IDS.has(id) || !isRecord(score) ||
      typeof score.drill !== 'number' || !Number.isFinite(score.drill) || score.drill < 0 || score.drill > 100 ||
      typeof score.quiz !== 'number' || !Number.isFinite(score.quiz) || score.quiz < 0 || score.quiz > 100) {
      throw new TypeError(`Invalid results for lesson “${id}”.`);
    }
    results[id] = { drill: score.drill, quiz: score.quiz };
  }
  if (!Array.isArray(value.days) || value.days.some((day) => !isDate(day)) || new Set(value.days).size !== value.days.length) {
    throw new TypeError('Practice dates must be unique valid local dates.');
  }
  if (!Array.isArray(value.boards)) throw new TypeError('Invalid saved boards.');
  const ids = new Set<string>();
  const boards = value.boards.map((board) => {
    if (!isRecord(board) || typeof board.id !== 'string' || !board.id || board.id.length > 100 || ids.has(board.id)) {
      throw new TypeError('Invalid or duplicate board ID.');
    }
    ids.add(board.id);
    return { id: board.id, design: validateDesign(board.design) };
  });
  return { version: 1, level: value.level as Level, results, days: [...value.days] as string[], boards };
}

function browserStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; }
  catch { return null; }
}

function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

export const storage: StorageAdapter = {
  read(): State {
    const target = browserStorage();
    if (!target) return defaultState();
    try {
      const raw = target.getItem(KEY);
      if (!raw) return defaultState();
      return validateState(JSON.parse(raw));
    }
    catch { return defaultState(); }
  },
  write(state): void {
    const target = browserStorage();
    if (!target) throw new Error('Local storage is unavailable; progress was not saved.');
    const checked = validateState(state);
    const serialized = JSON.stringify(checked);
    if (utf8ByteLength(serialized) > MAX_STORAGE_BYTES) {
      throw new RangeError('Saved progress exceeds the 1 MB backup limit. Delete older boards before saving more.');
    }
    try { target.setItem(KEY, serialized); }
    catch (error) {
      throw new Error(`Could not save progress: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
  async account() { return null; },
};

function freezeState(value: State): State {
  for (const result of Object.values(value.results)) Object.freeze(result);
  for (const board of value.boards) {
    if (board.design.itemTransforms) {
      for (const item of Object.values(board.design.itemTransforms)) Object.freeze(item);
      Object.freeze(board.design.itemTransforms);
    }
    Object.freeze(board.design);
    Object.freeze(board);
  }
  Object.freeze(value.results);
  Object.freeze(value.days);
  Object.freeze(value.boards);
  return Object.freeze(value);
}

let snapshot = freezeState(storage.read());
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };
const getSnapshot = () => snapshot;
const notify = () => { for (const listener of listeners) listener(); };

function commit(next: State): void {
  const checked = validateState(next);
  storage.write(checked);
  snapshot = freezeState(checked);
  notify();
}

export function useProgress(): State {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function setLevel(level: Level): void {
  if (!LEVELS.includes(level)) throw new TypeError('Unknown learning level.');
  commit({ ...snapshot, level });
}

function localDay(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function finish(id: string, drill: number, quiz: number): void {
  if (!LESSON_IDS.has(id)) throw new TypeError('Unknown lesson.');
  for (const score of [drill, quiz]) if (!Number.isFinite(score) || score < 0 || score > 100) throw new RangeError('Scores must be finite values from 0 to 100.');
  const previous = snapshot.results[id];
  const today = localDay();
  commit({
    ...snapshot,
    results: { ...snapshot.results, [id]: { drill: Math.max(previous?.drill ?? 0, drill), quiz: Math.max(previous?.quiz ?? 0, quiz) } },
    days: snapshot.days.includes(today) ? [...snapshot.days] : [...snapshot.days, today],
  });
}

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `board-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function saveBoard(design: Design): string {
  const checked = validateDesign(design);
  const id = makeId();
  commit({ ...snapshot, boards: [...snapshot.boards, { id, design: checked }] });
  return id;
}

export function removeBoard(id: string): void {
  commit({ ...snapshot, boards: snapshot.boards.filter((board) => board.id !== id) });
}

export function streak(state: State): number {
  const days = new Set(state.days.filter(isDate));
  const today = localDay();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(yesterdayDate.getDate()).padStart(2, '0')}`;
  let cursor = days.has(today) ? today : yesterday;
  if (!days.has(cursor)) return 0;
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    const [year, month, day] = cursor.split('-').map(Number);
    const date = new Date(year, month - 1, day - 1);
    cursor = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  return count;
}

export function serializeProgressJSON(state: State = snapshot): string {
  const pretty = JSON.stringify(state, null, 2);
  if (utf8ByteLength(pretty) <= MAX_STORAGE_BYTES) return pretty;
  const compact = JSON.stringify(state);
  if (utf8ByteLength(compact) <= MAX_STORAGE_BYTES) return compact;
  throw new RangeError('Progress backup exceeds the 1 MB limit. Delete older boards before exporting.');
}

export function exportJSON(): void {
  const payload = serializeProgressJSON(snapshot);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'typolab-progress.json';
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function importJSON(file: File): Promise<void> {
  if (!file || file.size > MAX_IMPORT_BYTES) throw new RangeError('Progress file is too large (maximum 1 MB).');
  const text = await file.text();
  if (utf8ByteLength(text) > MAX_IMPORT_BYTES) throw new RangeError('Progress file is too large (maximum 1 MB).');
  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch { throw new TypeError('Progress file is not valid JSON.'); }
  commit(validateState(parsed));
}

export function reset(): void {
  commit(defaultState());
}
