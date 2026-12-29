import type { Side } from '../../shared/lang';
import type { Design, DirectionMode, EngineId } from '../../shared/storage';

export type StudioPreset = {
  id: string;
  name: string;
  side: Side;
  design: Design;
};

const base = (side: Side, values: Partial<Design>): Design => ({
  text: side === 'ar' ? 'الخط حياة' : 'Typography',
  font: side === 'ar' ? 'Amiri' : 'Space Grotesk',
  weight: side === 'ar' ? 700 : 700,
  size: 96,
  tracking: side === 'ar' ? 0 : -2,
  leading: 1.05,
  align: 'center',
  casing: 'none',
  guides: true,
  side,
  engine: 'direction',
  direction: 'angled',
  dialAngle: 52,
  angle: -14,
  offsetX: 0,
  offsetY: 0,
  ...values,
});

function preset(side: Side, id: string, name: string, values: Partial<Design>): StudioPreset {
  return { id, name, side, design: { ...base(side, values), presetId: id } };
}

export const EN_PRESETS: StudioPreset[] = [
  preset('en', 'tilted-poem', 'Tilted Poem', { text: 'a little\nout of line', engine: 'direction', direction: 'angled', dialAngle: 53, angle: -17, size: 90, offsetX: -5, offsetY: 4 }),
  preset('en', 'wave-line', 'Wave Line', { text: 'letters in motion', engine: 'wave', direction: 'angled', dialAngle: 28, waveAmplitude: 48, waveWavelength: 310, wavePhase: 24 }),
  preset('en', 'word-tower', 'Word Tower', { text: 'MAKE\nROOM\nFOR\nTYPE', engine: 'tower', direction: 'vertical', dialAngle: 171, towerWidth: 430, size: 78, leading: 0.94 }),
  preset('en', 'ring-specimen', 'Ring Specimen', { text: 'FORM FOLLOWS FEELING', engine: 'radial', direction: 'radial', dialAngle: 218, radialMode: 'ring', radialRadius: 156, size: 48 }),
  preset('en', 'spiral-proof', 'Spiral Proof', { text: 'turn turn turn', engine: 'radial', direction: 'radial', dialAngle: 228, radialMode: 'spiral', radialRadius: 170, spiralTurns: 3, size: 44 }),
  preset('en', 'open-crest', 'Open Crest', { text: 'OPEN / FORM', engine: 'radial', direction: 'radial', dialAngle: 205, radialMode: 'arc', radialRadius: 164, arcSpan: 220, size: 60 }),
  preset('en', 'cut-up-grid', 'Cut-up Grid', { text: 'WORDS\nWILL\nWANDER', engine: 'cutup', direction: 'cascade', dialAngle: 118, cutupCols: 3, cutupStep: 72, angle: 90, size: 72 }),
  preset('en', 'mirror-line', 'Mirror Line', { text: 'FORM / MROF', engine: 'mirror', direction: 'mirror', dialAngle: 278, mirrorAxis: 'vertical', mirrorOffset: 32, mirrorReverse: true, size: 68 }),
  preset('en', 'chaos-seed', 'Chaos Seed', { text: 'beautiful\naccidents', engine: 'chaos', direction: 'free', dialAngle: 326, chaosSeed: 2841, chaosIntensity: 0.72, size: 76 }),
  preset('en', 'knockout', 'Knockout', { text: 'INK / VOID', engine: 'knockout', direction: 'angled', dialAngle: 44, knockoutStyle: 'ink', knockoutPadding: 28, angle: -8, size: 82 }),
  preset('en', 'optical-tuck', 'Optical Tuck', { text: 'FIT THE MEASURE', engine: 'squeeze', direction: 'straight', dialAngle: 2, squeezeMeasure: 650, size: 74 }),
  preset('en', 'accent-punch', 'Accent Punch', { text: 'MAKE IT\nMATTER', engine: 'direction', direction: 'angled', dialAngle: 66, angle: 11, size: 104, weight: 900, offsetY: -10 }),
  preset('en', 'cascade-drift', 'Cascade Drift', { text: 'drift\nthrough\ntype', engine: 'direction', direction: 'cascade', dialAngle: 110, angle: -9, offsetX: 34, offsetY: 8, size: 78 }),
  preset('en', 'vertical-axis', 'Vertical Axis', { text: 'VERTICAL', engine: 'direction', direction: 'vertical', dialAngle: 164, angle: 90, size: 80 }),
];

export const AR_PRESETS: StudioPreset[] = [
  preset('ar', 'arabic-tilted-poem', 'قصيدة مائلة', { text: 'حروف\nتتنفّس', font: 'Aref Ruqaa', direction: 'angled', dialAngle: 52, angle: -14, size: 92 }),
  preset('ar', 'arabic-wave-line', 'موجة الحروف', { text: 'الحروف في حركة', font: 'Noto Naskh Arabic', engine: 'wave', direction: 'angled', dialAngle: 30, waveAmplitude: 44, waveWavelength: 300, size: 78 }),
  preset('ar', 'kufi-tower', 'برج كوفي', { text: 'نور\nخط\nأثر', font: 'Reem Kufi', engine: 'tower', direction: 'vertical', dialAngle: 172, towerWidth: 390, size: 82, weight: 700 }),
  preset('ar', 'rotated-naskh-ring', 'حلقة نسخ', { text: 'الحرف حياة', font: 'Noto Naskh Arabic', engine: 'radial', direction: 'radial', dialAngle: 218, radialMode: 'ring', radialRadius: 160, angle: 90, size: 50 }),
  preset('ar', 'arabic-spiral-proof', 'برهان حلزوني', { text: 'نور يدور', font: 'Amiri', engine: 'radial', direction: 'radial', dialAngle: 230, radialMode: 'spiral', radialRadius: 168, spiralTurns: 3, size: 48 }),
  preset('ar', 'open-arc', 'قوس مفتوح', { text: 'جمال التكوين', font: 'Amiri', engine: 'radial', direction: 'radial', dialAngle: 205, radialMode: 'arc', arcSpan: 210, size: 58 }),
  preset('ar', 'cutup-poem', 'قصيدة مقطّعة', { text: 'شكل\nصوت\nمعنى', font: 'Cairo', engine: 'cutup', direction: 'cascade', dialAngle: 118, cutupCols: 3, cutupStep: 64, size: 68 }),
  preset('ar', 'mirror-script', 'سطر مرآتي', { text: 'نور الخط', font: 'Tajawal', engine: 'mirror', direction: 'mirror', dialAngle: 278, mirrorAxis: 'vertical', mirrorOffset: 30, mirrorReverse: true, size: 70 }),
  preset('ar', 'seed-of-form', 'بذرة الشكل', { text: 'حروف حرة', font: 'Aref Ruqaa', engine: 'chaos', direction: 'free', dialAngle: 326, chaosSeed: 6812, chaosIntensity: 0.68, size: 82 }),
  preset('ar', 'ink-counter', 'فراغ الحبر', { text: 'الخط حياة', font: 'Cairo', engine: 'knockout', direction: 'angled', dialAngle: 44, knockoutStyle: 'ink', knockoutPadding: 26, size: 78 }),
  preset('ar', 'tucked-measure', 'قياس مشدود', { text: 'جمال الحروف', font: 'Tajawal', engine: 'squeeze', direction: 'straight', dialAngle: 2, squeezeMeasure: 620, size: 76 }),
  preset('ar', 'cascade-drift-ar', 'انسياب متدرّج', { text: 'خط\nيتبع\nخطوة', font: 'Amiri', direction: 'cascade', dialAngle: 112, offsetX: 28, offsetY: 8, size: 88 }),
];

export function getPresetsForSide(side: Side): StudioPreset[] {
  return side === 'ar' ? AR_PRESETS : EN_PRESETS;
}

export function getDefaultDesign(side: Side): Design {
  return side === 'ar'
    ? { ...AR_PRESETS[3].design, text: 'الخط حياة', edition: 'AR · 01' }
    : { ...EN_PRESETS[0].design, text: 'Typography', edition: 'EN · 01' };
}

const DIRECTIONS: readonly DirectionMode[] = ['straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'free'];
const directionAngle: Record<DirectionMode, number> = {
  straight: 0, angled: -12, cascade: -8, vertical: 90, radial: 0, mirror: 0, free: 12,
};
const engineFor: Partial<Record<DirectionMode, EngineId>> = {
  radial: 'radial', mirror: 'mirror',
};

/** Map the full rotary sweep to its nearest named stop while preserving continuous angle motion. */
export function applyDirectionStop(design: Design, direction: DirectionMode, dialAngle?: number): Design {
  const raw = dialAngle ?? DIRECTIONS.indexOf(direction) * (360 / DIRECTIONS.length);
  const angle = ((raw % 360) + 360) % 360;
  const step = 360 / DIRECTIONS.length;
  const index = Math.floor((angle + step / 2) / step) % DIRECTIONS.length;
  const stop = DIRECTIONS[index];
  const local = ((angle - index * step + 540) % 360) - 180;
  const half = step / 2;
  const baseAngle = directionAngle[stop];
  const sweepAngle = stop === 'vertical' ? baseAngle + (local / half) * 8 : baseAngle + (local / half) * 16;
  return {
    ...design,
    direction: stop,
    dialAngle: angle,
    angle: Math.max(-180, Math.min(180, sweepAngle)),
    // The dial selects a direction composition. Leaving a previously selected
    // engine active (for example a radial preset) makes several dial stops
    // visually inert because those engines ignore `direction`.
    engine: engineFor[stop] ?? 'direction',
  };
}
