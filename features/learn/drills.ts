export type BilingualCopy = { en: string; ar: string };

export type DirectionDrill = {
  id: 'tilt-tension' | 'measure-squeeze' | 'wave-rhythm' | 'radial-seal' | 'mirror-balance';
  title: BilingualCopy;
  prompt: BilingualCopy;
  description: BilingualCopy;
  /** Inclusive score-100 interval for the control value. */
  target: { min: number; max: number; ideal: number; tolerance: number };
  initialValue: number;
  unit: '°' | 'px' | 'em';
  control: 'angle' | 'tracking' | 'waveAmplitude' | 'arcSpan' | 'mirrorOffset';
};

export const DIRECTION_DRILLS: DirectionDrill[] = [
  {
    id: 'tilt-tension',
    title: { en: 'Tilt for tension', ar: 'مِلْ لصنع التوتر' },
    prompt: {
      en: 'This line feels too stiff. Tilt it gently to give the composition tension.',
      ar: 'يبدو هذا السطر جامداً. أَمِلْه قليلاً لتمنح التكوين توتراً بصرياً.',
    },
    description: {
      en: 'Find a controlled diagonal: enough to disturb the baseline, not enough to lose its anchor.',
      ar: 'ابحث عن ميل مضبوط يحرّك خط الأساس من دون أن يفقد السطر ارتكازه.',
    },
    target: { min: 12, max: 24, ideal: 18, tolerance: 30 },
    initialValue: 0,
    unit: '°',
    control: 'angle',
  },
  {
    id: 'measure-squeeze',
    title: { en: 'Squeeze the measure', ar: 'اضغط عرض السطر' },
    prompt: {
      en: 'These letters are too loose. Tighten the tracking until the line sits in its measure.',
      ar: 'الحروف متباعدة أكثر من اللازم. قلّص التتبّع حتى يستقر السطر داخل عرضه.',
    },
    description: {
      en: 'Use measured negative tracking to pull the word together without closing its counters.',
      ar: 'استخدم تتبّعاً سالباً محسوباً لتقريب الحروف من دون إغلاق تجاويفها.',
    },
    target: { min: -6, max: -2, ideal: -4, tolerance: 10 },
    initialValue: 5,
    unit: 'px',
    control: 'tracking',
  },
  {
    id: 'wave-rhythm',
    title: { en: 'Give the line a wave', ar: 'امنح السطر موجة' },
    prompt: {
      en: 'The baseline is flat. Add a wave with enough lift to create a readable rhythm.',
      ar: 'خط الأساس مستوٍ. أضف موجة بارتفاع يصنع إيقاعاً واضحاً وسهل القراءة.',
    },
    description: {
      en: 'A moderate amplitude makes the line move while keeping each letter in the same phrase.',
      ar: 'تحرّك السعة المعتدلة السطر مع إبقاء الحروف ضمن العبارة نفسها.',
    },
    target: { min: 36, max: 56, ideal: 46, tolerance: 50 },
    initialValue: 0,
    unit: 'px',
    control: 'waveAmplitude',
  },
  {
    id: 'radial-seal',
    title: { en: 'Seal the ring', ar: 'أغلق الحلقة' },
    prompt: {
      en: 'Shape the type into a near-complete radial seal, leaving a deliberate breathing gap.',
      ar: 'شكّل الحروف كختم دائري شبه مكتمل، واترك فجوة مقصودة للتنفس.',
    },
    description: {
      en: 'A broad arc should read as a seal while its open end keeps the shape from feeling static.',
      ar: 'ينبغي أن يُقرأ القوس الواسع كختم، مع إبقاء نهايته المفتوحة حيوية.',
    },
    target: { min: 190, max: 230, ideal: 210, tolerance: 100 },
    initialValue: 120,
    unit: '°',
    control: 'arcSpan',
  },
  {
    id: 'mirror-balance',
    title: { en: 'Balance the mirror', ar: 'وازن الانعكاس' },
    prompt: {
      en: 'The two sides feel uneven. Bring the mirrored line close to its axis.',
      ar: 'يبدو الجانبان غير متوازنين. قرّب السطر المنعكس من محوره.',
    },
    description: {
      en: 'Keep the mirrored pair centered so neither side carries more visual weight.',
      ar: 'حافظ على تمركز الزوج المنعكس كي لا يطغى الثقل البصري في أحد الجانبين.',
    },
    target: { min: -8, max: 8, ideal: 0, tolerance: 40 },
    initialValue: 60,
    unit: 'px',
    control: 'mirrorOffset',
  },
];

export type DirectionDrillScore = {
  score: number;
  /** Signed distance from the ideal control value. */
  delta: number;
  passed: boolean;
  feedback: BilingualCopy;
};

/** Score continuously by distance from the target interval; every value in it earns 100. */
export function scoreDirectionDrill(drill: DirectionDrill | string, value: number): DirectionDrillScore {
  const definition = typeof drill === 'string'
    ? DIRECTION_DRILLS.find((item) => item.id === drill)
    : drill;
  if (!definition) throw new RangeError(`Unknown direction drill: ${String(drill)}`);
  if (!Number.isFinite(value)) throw new TypeError('Direction drill value must be finite.');

  const { min, max, ideal, tolerance } = definition.target;
  const delta = value - ideal;
  const distance = value < min ? min - value : value > max ? value - max : 0;
  const score = Math.round(Math.max(0, Math.min(100, 100 * (1 - distance / tolerance))));
  const passed = distance === 0;
  return {
    score,
    delta: Math.round(delta * 100) / 100,
    passed,
    feedback: passed
      ? {
          en: 'That direction lands in the target range. The composition feels intentional.',
          ar: 'تقع هذه الحركة ضمن النطاق المطلوب. يبدو التكوين مقصوداً ومتوازناً.',
        }
      : {
          en: score >= 60
            ? 'Close. Nudge the control toward the target range to refine the composition.'
            : 'Keep adjusting toward the target range; this move is still too far from the intended balance.',
          ar: score >= 60
            ? 'قريب. حرّك أداة التحكم قليلاً نحو النطاق المطلوب لصقل التكوين.'
            : 'واصل الضبط باتجاه النطاق المطلوب؛ ما زالت الحركة بعيدة عن التوازن المقصود.',
        },
  };
}
