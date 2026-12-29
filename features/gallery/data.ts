import { fonts } from '../../shared/fonts.ts';
import type { Level } from '../../shared/storage.ts';

export type Concept =
  | 'hierarchy'
  | 'kerning'
  | 'grid'
  | 'contrast'
  | 'pairing'
  | 'micro-typography';

export const CONCEPTS: readonly { id: Concept; label: string }[] = [
  { id: 'hierarchy', label: 'Hierarchy' },
  { id: 'kerning', label: 'Kerning' },
  { id: 'grid', label: 'Grid' },
  { id: 'contrast', label: 'Contrast' },
  { id: 'pairing', label: 'Pairing' },
  { id: 'micro-typography', label: 'Micro-typography' },
];

export type Specimen = {
  id: string;
  number: string;
  title: string;
  concept: Concept;
  level: Level;
  fontId: string;
  weight: number;
  secondaryFontId?: string;
  secondaryWeight?: number;
  creditName: string;
  creditUrl: string;
  why: string;
  surface: 'paper' | 'ink';
  span: '5' | '6' | '7';
  accentMark?: boolean;
  composition: {
    kind:
      | 'scale'
      | 'cascade'
      | 'kerning-pair'
      | 'caps-track'
      | 'columns'
      | 'baseline'
      | 'contrast-glyph'
      | 'slab-reverse'
      | 'pairing-editorial'
      | 'pairing-technical'
      | 'tabular'
      | 'hanging';
    engine?: 'wave' | 'squeeze' | 'tower' | 'cutup' | 'radial' | 'mirror' | 'chaos' | 'knockout';
    direction?: 'straight' | 'angled' | 'cascade' | 'vertical' | 'radial' | 'mirror' | 'free';
    angle?: number;
    side?: 'en' | 'ar';
    radialMode?: 'ring' | 'spiral' | 'arc';
    kicker: string;
    headline: string;
    subline?: string;
    body?: string;
    meta?: string;
  };
};

export type ReadingLink = {
  id: string;
  source: 'Typewolf' | 'Fonts In Use';
  title: string;
  url: string;
  note: string;
};

function catalogUrl(fontId: string): string {
  const entry = fonts.find((f) => f.id === fontId);
  if (!entry || !entry.url) {
    throw new Error(`Missing catalog credit URL for "${fontId}".`);
  }
  return entry.url;
}

export const SPECIMENS: readonly Specimen[] = [
  {
    id: 'scale-by-ratio',
    number: '01',
    title: 'Scale by Ratio',
    concept: 'hierarchy',
    level: 'Beginner',
    fontId: 'Inter',
    weight: 700,
    creditName: 'Inter · Google Fonts',
    creditUrl: catalogUrl('Inter'),
    why: 'A 3:1 jump between display heading and body copy establishes reading order before a single word is read.',
    surface: 'paper',
    span: '7',
    accentMark: true,
    composition: {
      kind: 'scale',
      kicker: '48 PX / 16 PX · 3:1 RATIO',
      headline: 'Form follows clarity.',
      subline: 'Lead the eye with deliberate size steps rather than decorative dividers.',
      meta: 'Display 700 · Body 400',
    },
  },
  {
    id: 'editorial-cascade',
    number: '02',
    title: 'Editorial Cascade',
    concept: 'hierarchy',
    level: 'Intermediate',
    fontId: 'DM Serif Display',
    weight: 400,
    creditName: 'DM Serif Display · Google Fonts',
    creditUrl: catalogUrl('DM Serif Display'),
    why: 'Tight 0.96 line-height holds multi-line display type as one unified block above the airy metadata line.',
    surface: 'ink',
    span: '5',
    composition: {
      kind: 'cascade',
      kicker: 'ISSUE 04 · LEAD',
      headline: 'Quiet authority in large serif.',
      body: 'When headlines stack, tighten leading so ascenders and descenders lock together.',
      meta: 'Leading 0.96 · Reversed ground',
    },
  },
  {
    id: 'diagonal-pairings',
    number: '03',
    title: 'Diagonal Pairings',
    concept: 'kerning',
    level: 'Beginner',
    fontId: 'Playfair Display',
    weight: 700,
    creditName: 'Playfair Display · Google Fonts',
    creditUrl: catalogUrl('Playfair Display'),
    why: 'Opposing diagonals like A and V leave visual gaps unless optically tucked closer at display sizes.',
    surface: 'ink',
    span: '5',
    accentMark: true,
    composition: {
      kind: 'kerning-pair',
      kicker: 'OPTICAL KERNING · DISPLAY',
      headline: 'AVATAR',
      subline: 'A–V–A negative space balanced',
      meta: 'Optical pair check · 700',
    },
  },
  {
    id: 'all-caps-tracking',
    number: '04',
    title: 'All-Caps Tracking',
    concept: 'kerning',
    level: 'Intermediate',
    fontId: 'Space Grotesk',
    weight: 700,
    creditName: 'Space Grotesk · Google Fonts',
    creditUrl: catalogUrl('Space Grotesk'),
    why: 'Uppercase letters share uniform height and need positive tracking (+0.14em) so counters breathe.',
    surface: 'paper',
    span: '7',
    composition: {
      kind: 'caps-track',
      kicker: 'TRACKING +0.14 EM',
      headline: 'SWISS EXHIBITION',
      subline: 'Never track lowercase body text wide; reserve open letter-spacing for capitals.',
      meta: 'Uppercase · Open counters',
    },
  },
  {
    id: 'modular-column',
    number: '05',
    title: 'Modular Column',
    concept: 'grid',
    level: 'Intermediate',
    fontId: 'Work Sans',
    weight: 500,
    creditName: 'Work Sans · Google Fonts',
    creditUrl: catalogUrl('Work Sans'),
    why: 'Aligning folios, captions, and text blocks to shared vertical axes makes asymmetrical layouts feel calm.',
    surface: 'paper',
    span: '6',
    composition: {
      kind: 'columns',
      kicker: '3-COLUMN MEASURE',
      headline: 'Grid as quiet scaffolding',
      body: 'Shared vertical rails let varied text lengths coexist without visual clutter.',
      meta: 'Col 01 · Col 02 · Col 03',
    },
  },
  {
    id: 'swiss-baseline',
    number: '06',
    title: 'Swiss Baseline',
    concept: 'grid',
    level: 'Expert',
    fontId: 'Source Sans 3',
    weight: 600,
    creditName: 'Source Sans 3 · Google Fonts',
    creditUrl: catalogUrl('Source Sans 3'),
    why: 'Locking headlines and marginalia to multiples of the body line-height creates rhythm across columns.',
    surface: 'ink',
    span: '6',
    accentMark: true,
    composition: {
      kind: 'baseline',
      kicker: '8 PX BASELINE INCREMENTS',
      headline: 'Measure & Rhythm',
      body: '45–75 characters per line keeps the return sweep effortless across long-form reading.',
      meta: 'Baseline grid · 600',
    },
  },
  {
    id: 'thick-and-hairline',
    number: '07',
    title: 'Thick & Hairline',
    concept: 'contrast',
    level: 'Beginner',
    fontId: 'Playfair Display',
    weight: 400,
    creditName: 'Playfair Display · Google Fonts',
    creditUrl: catalogUrl('Playfair Display'),
    why: 'High stroke contrast between vertical stems and razor-thin serifs shines at large sizes on clean paper.',
    surface: 'paper',
    span: '5',
    composition: {
      kind: 'contrast-glyph',
      kicker: 'STROKE MODULATION',
      headline: 'Rg&',
      subline: 'High-contrast serifs command attention in titles; avoid them below 14 px.',
      meta: 'Transitional serif · 400',
    },
  },
  {
    id: 'slab-vs-ink',
    number: '08',
    title: 'Slab vs. Ink',
    concept: 'contrast',
    level: 'Intermediate',
    fontId: 'Arvo',
    weight: 700,
    creditName: 'Arvo · Google Fonts',
    creditUrl: catalogUrl('Arvo'),
    why: 'Sturdy, low-contrast slab serifs hold their crisp edges even when reversed in white on deep ink.',
    surface: 'ink',
    span: '7',
    composition: {
      kind: 'slab-reverse',
      kicker: 'REVERSAL LEGIBILITY',
      headline: 'HOLD THE LINE',
      subline: 'Thick, bracketed terminals resist halation on dark grounds.',
      meta: 'Geometric slab · 700',
    },
  },
  {
    id: 'serif-meets-ui',
    number: '09',
    title: 'Serif Meets UI',
    concept: 'pairing',
    level: 'Beginner',
    fontId: 'Libre Baskerville',
    weight: 700,
    secondaryFontId: 'Inter',
    secondaryWeight: 400,
    creditName: 'Libre Baskerville · Google Fonts',
    creditUrl: catalogUrl('Libre Baskerville'),
    why: 'Warm editorial serif headings paired with neutral grotesque sans labels separate voice from interface.',
    surface: 'paper',
    span: '7',
    composition: {
      kind: 'pairing-editorial',
      kicker: 'LIBRE BASKERVILLE + INTER',
      headline: 'The Literary Review',
      body: 'Neutral UI sans handles dates, tags, and controls while the serif carries the editorial voice.',
      meta: 'Serif 700 · Sans 400',
    },
  },
  {
    id: 'humanist-and-mono',
    number: '10',
    title: 'Humanist & Mono',
    concept: 'pairing',
    level: 'Expert',
    fontId: 'Lora',
    weight: 600,
    secondaryFontId: 'IBM Plex Mono',
    secondaryWeight: 400,
    creditName: 'Lora · Google Fonts',
    creditUrl: catalogUrl('Lora'),
    why: 'Calligraphic serif prose gains precision when paired with a crisp monospaced face for data and notes.',
    surface: 'paper',
    span: '5',
    accentMark: true,
    composition: {
      kind: 'pairing-technical',
      kicker: 'LORA + IBM PLEX MONO',
      headline: 'Field Specimen 09',
      body: 'FIG. 09 — 18.4 MM · INDEX 400',
      meta: 'Warm prose · Technical index',
    },
  },
  {
    id: 'tabular-figures',
    number: '11',
    title: 'Tabular Figures',
    concept: 'micro-typography',
    level: 'Expert',
    fontId: 'Space Mono',
    weight: 700,
    creditName: 'Space Mono · Google Fonts',
    creditUrl: catalogUrl('Space Mono'),
    why: 'Equal-width numerals keep financial columns, timestamps, and indices vertically aligned without jitter.',
    surface: 'ink',
    span: '6',
    composition: {
      kind: 'tabular',
      kicker: 'TABULAR LINING NUMERALS',
      headline: '01:48.92',
      subline: '02:04.15\n03:19.07',
      meta: 'Fixed-width figures · 700',
    },
  },
  {
    id: 'hanging-quotes',
    number: '12',
    title: 'Hanging Quotes & Dashes',
    concept: 'micro-typography',
    level: 'Expert',
    fontId: 'Roboto Slab',
    weight: 400,
    creditName: 'Roboto Slab · Google Fonts',
    creditUrl: catalogUrl('Roboto Slab'),
    why: 'Pulling opening quotation marks into the left margin keeps the vertical edge of the text block optically flush.',
    surface: 'paper',
    span: '6',
    accentMark: true,
    composition: {
      kind: 'hanging',
      kicker: 'OPTICAL MARGIN ALIGNMENT',
      headline: '“Type is a quiet art—until it isn’t.”',
      body: 'Use true em-dashes (—) for breaks and en-dashes (–) for numeric ranges.',
      meta: 'Hanging punctuation · 400',
    },
  },
  {
    id: 'baseline-wave', number: '13', title: 'Wave Line', concept: 'grid', level: 'Intermediate', fontId: 'Space Grotesk', weight: 700,
    creditName: 'Space Grotesk · Google Fonts', creditUrl: catalogUrl('Space Grotesk'),
    why: 'The Baseline Wave engine carries each glyph along a measured sine path, keeping the phrase readable while its rhythm bends.',
    surface: 'paper', span: '6', composition: { kind: 'baseline', engine: 'wave', direction: 'free', kicker: 'ENGINE 01 · BASELINE WAVE', headline: 'A line in motion', meta: 'Amplitude 32 · Wavelength 180' },
  },
  {
    id: 'optical-squeeze', number: '14', title: 'Measure Squeeze', concept: 'kerning', level: 'Expert', fontId: 'Inter', weight: 700,
    creditName: 'Inter · Google Fonts', creditUrl: catalogUrl('Inter'),
    why: 'The Optical Squeeze engine adjusts tracking to meet a fixed measure, so the phrase fills its frame without changing size.',
    surface: 'ink', span: '6', composition: { kind: 'caps-track', engine: 'squeeze', direction: 'straight', kicker: 'ENGINE 02 · FIXED MEASURE', headline: 'FILL THE FRAME', meta: 'Optical tracking · 420 px' },
  },
  {
    id: 'word-tower', number: '15', title: 'Word Tower', concept: 'hierarchy', level: 'Intermediate', fontId: 'DM Serif Display', weight: 400,
    creditName: 'DM Serif Display · Google Fonts', creditUrl: catalogUrl('DM Serif Display'),
    why: 'The Word Tower engine gives each word its own line and optical scale, turning sentence length into a vertical hierarchy.',
    surface: 'paper', span: '5', composition: { kind: 'cascade', engine: 'tower', direction: 'vertical', kicker: 'ENGINE 03 · OPTICAL TOWER', headline: 'Small words\nmake\na tall\nidea', meta: 'Auto-leading · Per-line scale' },
  },
  {
    id: 'cutup-grid', number: '16', title: 'Cut-up Grid', concept: 'grid', level: 'Expert', fontId: 'Space Mono', weight: 700,
    creditName: 'Space Mono · Google Fonts', creditUrl: catalogUrl('Space Mono'),
    why: 'The Cut-up engine rotates alternate lines and offsets them by half a cell, making the reflow itself carry the beat.',
    surface: 'ink', span: '7', composition: { kind: 'columns', engine: 'cutup', direction: 'cascade', kicker: 'ENGINE 04 · HALF-DROP', headline: 'CUT / TURN / SET', meta: 'Alternate lines · 90° turn' },
  },
  {
    id: 'ring-specimen', number: '17', title: 'Ring Specimen', concept: 'contrast', level: 'Expert', fontId: 'Playfair Display', weight: 700,
    creditName: 'Playfair Display · Google Fonts', creditUrl: catalogUrl('Playfair Display'),
    why: 'The Radial engine places a complete phrase around a circular baseline, using the center as a quiet anchor.',
    surface: 'paper', span: '6', composition: { kind: 'contrast-glyph', engine: 'radial', direction: 'radial', radialMode: 'ring', kicker: 'ENGINE 05 · RADIAL / RING', headline: '◌', subline: 'LETTERFORM / ORBIT / RETURN', meta: 'Closed baseline · 360°' },
  },
  {
    id: 'mirror-line', number: '18', title: 'Mirror Line', concept: 'contrast', level: 'Expert', fontId: 'Work Sans', weight: 700,
    creditName: 'Work Sans · Google Fonts', creditUrl: catalogUrl('Work Sans'),
    why: 'The Mirror engine holds a shared vertical axis while reversing its second line, making symmetry and reading direction visible.',
    surface: 'ink', span: '6', composition: { kind: 'tabular', engine: 'mirror', direction: 'mirror', kicker: 'ENGINE 06 · AXIS + REVERSAL', headline: 'FORM', subline: 'MROF\nFORM', meta: 'Vertical axis · Reversed return' },
  },
  {
    id: 'chaos-seed', number: '19', title: 'Chaos Seed', concept: 'pairing', level: 'Intermediate', fontId: 'Lora', weight: 700,
    creditName: 'Lora · Google Fonts', creditUrl: catalogUrl('Lora'),
    why: 'The Chaos engine varies each glyph from one fixed seed, so the line feels unsettled but remains reproducible.',
    surface: 'paper', span: '5', composition: { kind: 'baseline', engine: 'chaos', direction: 'free', kicker: 'ENGINE 07 · SEED 4821', headline: 'Order, unsettled.', meta: 'Per-letter offset · Fixed seed' },
  },
  {
    id: 'knockout-negative', number: '20', title: 'Knockout', concept: 'contrast', level: 'Expert', fontId: 'Arvo', weight: 700,
    creditName: 'Arvo · Google Fonts', creditUrl: catalogUrl('Arvo'),
    why: 'The Knockout engine cuts type from a solid ink block, letting the word’s counters and silhouette define the negative space.',
    surface: 'paper', span: '7', composition: { kind: 'slab-reverse', engine: 'knockout', direction: 'angled', angle: -8, kicker: 'ENGINE 08 · NEGATIVE', headline: 'CUT THROUGH', meta: 'Ink block · Knockout letters' },
  },
  {
    id: 'rotated-naskh-ring', number: '21', title: 'Rotated Naskh Ring', concept: 'contrast', level: 'Expert', fontId: 'Amiri', weight: 700,
    creditName: 'Amiri · Google Fonts', creditUrl: catalogUrl('Amiri'),
    why: 'The Radial engine turns a Naskh phrase into a closed orbit, preserving Arabic shaping while direction becomes circular.',
    surface: 'ink', span: '6', composition: { kind: 'contrast-glyph', engine: 'radial', direction: 'radial', radialMode: 'ring', side: 'ar', kicker: 'المحرّك 05 · حلقة نسخ', headline: 'جمال الحرف', meta: 'حلقة مغلقة · نسخ' },
  },
  {
    id: 'kufi-tower', number: '22', title: 'Kufi Tower', concept: 'hierarchy', level: 'Expert', fontId: 'Reem Kufi', weight: 700,
    creditName: 'Reem Kufi · Google Fonts', creditUrl: catalogUrl('Reem Kufi'),
    why: 'The Word Tower engine stacks Arabic words as a tall geometric column, using compact Kufi forms to strengthen the vertical axis.',
    surface: 'paper', span: '5', composition: { kind: 'cascade', engine: 'tower', direction: 'vertical', side: 'ar', kicker: 'المحرّك 03 · برج كوفي', headline: 'حرف\nيبني\nفضاء', meta: 'تراص بصري · خط كوفي' },
  },
];

export const READING_RAIL: readonly ReadingLink[] = [
  {
    id: 'typewolf-google-fonts',
    source: 'Typewolf',
    title: 'The 40 Best Google Fonts',
    url: 'https://www.typewolf.com/google-fonts',
    note: 'Curated open-source faces evaluated for real editorial and web pairing.',
  },
  {
    id: 'typewolf-inter',
    source: 'Typewolf',
    title: 'Inter Combinations & Specimens',
    url: 'https://www.typewolf.com/inter',
    note: 'Live sites pairing Inter with serifs and monospaced accents.',
  },
  {
    id: 'typewolf-playfair',
    source: 'Typewolf',
    title: 'Playfair Display in Practice',
    url: 'https://www.typewolf.com/playfair-display',
    note: 'Examples of high-contrast display serifs in contemporary layouts.',
  },
  {
    id: 'fontsinuse-editorial',
    source: 'Fonts In Use',
    title: 'Editorial Typography Archive',
    url: 'https://fontsinuse.com/search?terms=editorial',
    note: 'Documented print and digital editorial compositions with full typeface credits.',
  },
  {
    id: 'fontsinuse-specimen',
    source: 'Fonts In Use',
    title: 'Type Specimen Index',
    url: 'https://fontsinuse.com/search?terms=specimen',
    note: 'Historical and modern foundry specimen sheets cataloged by designer and date.',
  },
];
