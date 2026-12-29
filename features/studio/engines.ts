import { isArabicText, segmentArabicRuns, UI_COPY } from '../../shared/lang';
import { fonts, type FontEntry } from '../../shared/fonts';
import { normalizeDesign, type Design, type NormalizedDesign } from '../../shared/storage';

export const SHEET_WIDTH = 800;
export const SHEET_HEIGHT = 500;
export const SHEET_INSET = 48;

const CONTENT_WIDTH = SHEET_WIDTH - SHEET_INSET * 2;
const CONTENT_HEIGHT = SHEET_HEIGHT - SHEET_INSET * 2;
const CENTER_X = SHEET_WIDTH / 2;
const CENTER_Y = SHEET_HEIGHT / 2;

export const PAPER_COLOR = '#f6f5ef';
export const INK_COLOR = '#151513';
export const ACCENT_COLOR = '#ff5325';
export const RULE_COLOR = '#c9c8c0';

export type MeasureFn = (text: string, fontSize: number) => number;

export type PositionedRun = {
  id?: string;
  text: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  fontSize: number;
  tracking: number;
  fill: string;
  textAlign: 'left' | 'center' | 'right';
  rtl: boolean;
  opacity?: number;
};

export type RunFrame = {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  angle: number;
  hx: number;
  hy: number;
};

export type LayoutBlock = {
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  angle: number;
  cx: number;
  cy: number;
  rx?: number;
};

export type LayoutGuide =
  | {
      kind: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      style: 'baseline' | 'rule' | 'xheight' | 'axis';
    }
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      style: 'rule' | 'baseline';
    }
  | {
      kind: 'polyline';
      points: { x: number; y: number }[];
      style: 'baseline' | 'rule';
    }
  | {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      style: 'rule' | 'box';
    };

export type EngineLayout = {
  runs: PositionedRun[];
  blocks: LayoutBlock[];
  guides: LayoutGuide[];
  bounds: { x: number; y: number; width: number; height: number };
  telemetry: {
    engineLabel: string;
    directionLabel: string;
    computedTrackingPx?: number;
    computedTrackingEm?: number;
    measurePx?: number;
    seed?: number;
    angleDeg: number;
    lineCount: number;
  };
  handle: { cx: number; cy: number; hx: number; hy: number };
  overflow: boolean;
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeedWithText(seed: number, text: string): number {
  let h = (2166136261 ^ (Math.round(seed) >>> 0)) >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function getResolvedWeight(fontId: string, requestedWeight: number): number {
  const entry = fonts.find((f) => f.id === fontId);
  if (!entry || entry.weights.length === 0) return requestedWeight;
  if (entry.weights.includes(requestedWeight)) return requestedWeight;
  let best = entry.weights[0];
  let bestDiff = Math.abs(best - requestedWeight);
  for (const w of entry.weights) {
    const diff = Math.abs(w - requestedWeight);
    if (diff < bestDiff) {
      best = w;
      bestDiff = diff;
    }
  }
  return best;
}

export function getFontEntry(fontId: string): FontEntry | undefined {
  return fonts.find((f) => f.id === fontId);
}

function applyCasing(text: string, casing: Design['casing']): string {
  if (casing === 'uppercase') return text.toUpperCase();
  if (casing === 'lowercase') return text.toLowerCase();
  return text;
}

const NARROW_RE = /[ijlI1.,;:'"|!()\[\]{}]/;
const WIDE_RE = /[MW@%#&]/;
const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function estimateTextWidth(text: string, fontSize: number): number {
  if (!text) return 0;
  let units = 0;
  for (const ch of Array.from(text)) {
    if (ch === ' ') units += 0.28;
    else if (ARABIC_CHAR_RE.test(ch)) units += 0.48;
    else if (NARROW_RE.test(ch)) units += 0.28;
    else if (WIDE_RE.test(ch)) units += 0.86;
    else if (ch >= 'A' && ch <= 'Z') units += 0.66;
    else units += 0.54;
  }
  return units * fontSize;
}

function measureTracked(
  text: string,
  fontSize: number,
  tracking: number,
  rtl: boolean,
  measure: MeasureFn,
): number {
  if (!text) return 0;
  const base = measure(text, fontSize);
  if (rtl || tracking === 0) return base;
  const count = Array.from(text).length;
  return base + Math.max(0, count - 1) * tracking;
}

function wrapLines(
  text: string,
  fontSize: number,
  tracking: number,
  maxWidth: number,
  rtl: boolean,
  measure: MeasureFn,
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para === '') {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureTracked(candidate, fontSize, tracking, rtl, measure) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = '';
      }
      if (measureTracked(word, fontSize, tracking, rtl, measure) <= maxWidth) {
        current = word;
      } else {
        // Break oversized word into chunks
        const chars = Array.from(word);
        let chunk = '';
        for (const ch of chars) {
          const next = chunk + ch;
          if (chunk.length > 0 && measureTracked(next, fontSize, tracking, rtl, measure) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        if (chunk) current = chunk;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function segmentUnits(text: string, rtl: boolean): string[] {
  if (!text) return [];
  if (rtl) return segmentArabicRuns(text);
  return Array.from(text);
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function computeHandle(cx: number, cy: number, angleDeg: number, radius = 140): { cx: number; cy: number; hx: number; hy: number } {
  const rad = degToRad(angleDeg);
  return {
    cx,
    cy,
    hx: cx + Math.cos(rad) * radius,
    hy: cy + Math.sin(rad) * radius,
  };
}

function computeBoundsFromRuns(runs: PositionedRun[], blocks: LayoutBlock[]): { x: number; y: number; width: number; height: number } {
  if (runs.length === 0 && blocks.length === 0) {
    return { x: SHEET_INSET, y: SHEET_INSET, width: CONTENT_WIDTH, height: CONTENT_HEIGHT };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const b of blocks) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }

  for (const r of runs) {
    const pad = r.fontSize * 0.8 * Math.max(Math.abs(r.scaleX), Math.abs(r.scaleY));
    minX = Math.min(minX, r.x - pad);
    minY = Math.min(minY, r.y - pad);
    maxX = Math.max(maxX, r.x + pad);
    maxY = Math.max(maxY, r.y + pad);
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

function layoutDirectionEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [];
  const effectiveTracking = rtl ? 0 : nd.tracking;

  if (nd.direction === 'radial') {
    const flat = text.replace(/\r?\n/g, ' ').trim();
    const units = segmentUnits(flat, rtl);
    const r = nd.radialRadius;
    const step = units.length > 0 ? (Math.PI * 2) / units.length : 0;
    const baseOffset = degToRad(nd.angle - 90);
    for (let i = 0; i < units.length; i += 1) {
      const unit = units[i];
      if (!unit.trim()) continue;
      const idx = rtl ? units.length - 1 - i : i;
      const theta = baseOffset + idx * step;
      runs.push({
        text: unit,
        x: cx + Math.cos(theta) * r,
        y: cy + Math.sin(theta) * r,
        angle: theta + Math.PI / 2,
        scaleX: 1,
        scaleY: 1,
        fontSize: nd.size,
        tracking: 0,
        fill: INK_COLOR,
        textAlign: 'center',
        rtl,
      });
    }
    guides.push({ kind: 'circle', cx, cy, r, style: 'baseline' });
    return {
      runs,
      blocks: [],
      guides,
      overflow: r + nd.size > Math.min(CONTENT_WIDTH, CONTENT_HEIGHT) / 2 + 40,
      angleDeg: nd.angle,
      lineCount: 1,
    };
  }

  if (nd.direction === 'mirror') {
    const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
    const primary = lines[0] ?? text;
    const secondaryRaw = lines[1] ?? primary;
    const secondary = nd.mirrorReverse
      ? (rtl ? secondaryRaw.split(/\s+/).reverse().join(' ') : Array.from(secondaryRaw).reverse().join(''))
      : secondaryRaw;
    const gap = 28;
    const lineH = nd.size * nd.leading;
    const w1 = measureTracked(primary, nd.size, effectiveTracking, rtl, measure);
    const w2 = measureTracked(secondary, nd.size, effectiveTracking, rtl, measure);

    runs.push({
      text: primary,
      x: cx - gap / 2 - w1,
      y: cy + nd.size * 0.3,
      angle: degToRad(nd.angle),
      scaleX: 1,
      scaleY: 1,
      fontSize: nd.size,
      tracking: effectiveTracking,
      fill: INK_COLOR,
      textAlign: 'left',
      rtl,
    });
    const flipped = !nd.mirrorReverse;
    runs.push({
      text: secondary,
      x: flipped ? cx + gap / 2 + w2 : cx + gap / 2,
      y: cy + nd.size * 0.3 + (lines.length > 1 ? lineH * 0.15 : 0),
      angle: degToRad(-nd.angle),
      scaleX: flipped ? -1 : 1,
      scaleY: 1,
      fontSize: nd.size,
      tracking: effectiveTracking,
      fill: ACCENT_COLOR,
      textAlign: 'left',
      rtl,
    });
    guides.push({ kind: 'line', x1: cx, y1: SHEET_INSET, x2: cx, y2: SHEET_HEIGHT - SHEET_INSET, style: 'axis' });
    return {
      runs,
      blocks: [],
      guides,
      overflow: Math.max(w1, w2) + gap > CONTENT_WIDTH / 2 + 120,
      angleDeg: nd.angle,
      lineCount: 2,
    };
  }

  // straight, angled, cascade, vertical, free
  const lines = wrapLines(text, nd.size, effectiveTracking, CONTENT_WIDTH, rtl, measure);
  const lineHeight = nd.size * nd.leading;
  const totalHeight = lines.length * lineHeight;
  const startY = cy - totalHeight / 2 + nd.size * 0.72;

  let angleDeg = nd.angle;
  if (nd.direction === 'angled' && angleDeg === 0) angleDeg = -18;
  if (nd.direction === 'vertical' && angleDeg === 0) angleDeg = -90;
  if (nd.direction === 'cascade' && angleDeg === 0) angleDeg = -6;
  const angleRad = degToRad(angleDeg);

  let overflow = false;
  const cascadeStep = nd.direction === 'cascade' ? Math.min(44, Math.max(18, nd.size * 0.45)) : 0;

  lines.forEach((lineText, idx) => {
    const w = measureTracked(lineText, nd.size, effectiveTracking, rtl, measure);
    if (w > CONTENT_WIDTH + 0.5) overflow = true;

    let localX = -w / 2;
    if (nd.align === 'left') localX = -CONTENT_WIDTH / 2;
    else if (nd.align === 'right') localX = CONTENT_WIDTH / 2 - w;

    if (nd.direction === 'cascade') {
      const shift = (idx - (lines.length - 1) / 2) * cascadeStep;
      localX += shift;
    }

    const localY = startY + idx * lineHeight - cy;
    const tokens = lineText.split(/(\s+)/).filter(Boolean);
    const wordTokens = tokens.filter((t) => !/^\s+$/.test(t));

    if (wordTokens.length > 1 && !rtl) {
      let charOffset = 0;
      for (const token of tokens) {
        if (!/^\s+$/.test(token)) {
          const prefixW = charOffset > 0
            ? measure(lineText.slice(0, charOffset), nd.size) + charOffset * effectiveTracking
            : 0;
          const wordLocalX = localX + prefixW;
          const rx = cx + wordLocalX * Math.cos(angleRad) - localY * Math.sin(angleRad);
          const ry = cy + wordLocalX * Math.sin(angleRad) + localY * Math.cos(angleRad);
          runs.push({
            text: token,
            x: rx,
            y: ry,
            width: measureTracked(token, nd.size, effectiveTracking, false, measure),
            height: nd.size,
            angle: angleRad,
            scaleX: 1,
            scaleY: 1,
            fontSize: nd.size,
            tracking: effectiveTracking,
            fill: INK_COLOR,
            textAlign: 'left',
            rtl: false,
          });
        }
        charOffset += token.length;
      }
    } else if (wordTokens.length > 1 && rtl && !/[A-Za-z0-9]/.test(lineText)) {
      let cursorRight = localX + w;
      for (const token of tokens) {
        const tw = measure(token, nd.size);
        if (!/^\s+$/.test(token)) {
          const wordCenterX = cursorRight - tw / 2;
          const rx = cx + wordCenterX * Math.cos(angleRad) - localY * Math.sin(angleRad);
          const ry = cy + wordCenterX * Math.sin(angleRad) + localY * Math.cos(angleRad);
          runs.push({
            text: token,
            x: rx,
            y: ry,
            width: tw,
            height: nd.size,
            angle: angleRad,
            scaleX: 1,
            scaleY: 1,
            fontSize: nd.size,
            tracking: 0,
            fill: INK_COLOR,
            textAlign: 'center',
            rtl: true,
          });
        }
        cursorRight -= tw;
      }
    } else {
      const rx = cx + localX * Math.cos(angleRad) - localY * Math.sin(angleRad);
      const ry = cy + localX * Math.sin(angleRad) + localY * Math.cos(angleRad);

      runs.push({
        text: lineText,
        x: rx,
        y: ry,
        width: w,
        height: nd.size,
        angle: angleRad,
        scaleX: 1,
        scaleY: 1,
        fontSize: nd.size,
        tracking: effectiveTracking,
        fill: INK_COLOR,
        textAlign: 'left',
        rtl,
      });
    }

    const gx1 = cx + (-CONTENT_WIDTH / 2) * Math.cos(angleRad) - localY * Math.sin(angleRad);
    const gy1 = cy + (-CONTENT_WIDTH / 2) * Math.sin(angleRad) + localY * Math.cos(angleRad);
    const gx2 = cx + (CONTENT_WIDTH / 2) * Math.cos(angleRad) - localY * Math.sin(angleRad);
    const gy2 = cy + (CONTENT_WIDTH / 2) * Math.sin(angleRad) + localY * Math.cos(angleRad);
    guides.push({ kind: 'line', x1: gx1, y1: gy1, x2: gx2, y2: gy2, style: 'baseline' });
  });

  if (totalHeight > CONTENT_HEIGHT + 24) overflow = true;

  return { runs, blocks: [], guides, overflow, angleDeg, lineCount: lines.length };
}

function layoutWaveEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const flat = text.replace(/\r?\n/g, ' ').trim();
  const units = segmentUnits(flat, rtl);
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const amp = nd.waveAmplitude;
  const lambda = Math.max(80, nd.waveWavelength);
  const phaseRad = degToRad(nd.wavePhase);
  const effectiveTracking = rtl ? 0 : nd.tracking;

  const widths = units.map((u) => measure(u, nd.size));
  const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, units.length - 1) * effectiveTracking;
  const startX = cx - totalW / 2;

  const runs: PositionedRun[] = [];
  let cursor = startX;
  const orderedUnits = rtl ? [...units].reverse() : units;
  const orderedWidths = rtl ? [...widths].reverse() : widths;

  for (let i = 0; i < orderedUnits.length; i += 1) {
    const unit = orderedUnits[i];
    const uw = orderedWidths[i];
    const xCenter = cursor + uw / 2;
    const arg = (2 * Math.PI * (xCenter - startX)) / lambda + phaseRad;
    const y = cy + amp * Math.sin(arg);
    const slope = amp * ((2 * Math.PI) / lambda) * Math.cos(arg);
    const angle = Math.atan(slope);

    if (unit.trim()) {
      runs.push({
        text: unit,
        x: xCenter,
        y,
        angle,
        scaleX: 1,
        scaleY: 1,
        fontSize: nd.size,
        tracking: 0,
        fill: INK_COLOR,
        textAlign: 'center',
        rtl,
      });
    }
    cursor += uw + effectiveTracking;
  }

  const wavePoints: { x: number; y: number }[] = [];
  const steps = 40;
  for (let s = 0; s <= steps; s += 1) {
    const px = SHEET_INSET + (CONTENT_WIDTH * s) / steps;
    const arg = (2 * Math.PI * (px - startX)) / lambda + phaseRad;
    wavePoints.push({ x: px, y: cy + amp * Math.sin(arg) });
  }

  return {
    runs,
    blocks: [],
    guides: [{ kind: 'polyline', points: wavePoints, style: 'baseline' }],
    overflow: totalW > CONTENT_WIDTH + 60,
    angleDeg: nd.angle,
    lineCount: 1,
  };
}

function layoutSqueezeEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & {
  computedTrackingPx: number;
  computedTrackingEm: number;
  measurePx: number;
  angleDeg: number;
  lineCount: number;
} {
  const measurePx = nd.squeezeMeasure;
  const rawLines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const lines = rawLines.length > 0 ? rawLines : [text];
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const lineHeight = nd.size * nd.leading;
  const totalHeight = lines.length * lineHeight;
  const startY = cy - totalHeight / 2 + nd.size * 0.72;
  const leftX = cx - measurePx / 2;
  const rightX = cx + measurePx / 2;

  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [
    { kind: 'line', x1: leftX, y1: SHEET_INSET, x2: leftX, y2: SHEET_HEIGHT - SHEET_INSET, style: 'axis' },
    { kind: 'line', x1: rightX, y1: SHEET_INSET, x2: rightX, y2: SHEET_HEIGHT - SHEET_INSET, style: 'axis' },
  ];

  let firstTrackingPx = 0;

  lines.forEach((lineText, idx) => {
    const y = startY + idx * lineHeight;
    const units = segmentUnits(lineText, rtl);
    const naturalWidth = units.reduce((sum, u) => sum + measure(u, nd.size), 0);
    const gaps = Math.max(1, units.length - 1);
    const delta = measurePx - naturalWidth;
    const rawTracking = delta / gaps;
    const computedTracking = Math.max(-nd.size * 0.35, Math.min(nd.size * 1.6, rawTracking));
    if (idx === 0) firstTrackingPx = computedTracking;

    if (rtl) {
      // Place connected Arabic runs from rightX leftward without breaking cursive ligatures
      let cursorRight = rightX;
      for (const unit of units) {
        const uw = measure(unit, nd.size);
        if (unit.trim()) {
          runs.push({
            text: unit,
            x: cursorRight - uw / 2,
            y,
            angle: 0,
            scaleX: 1,
            scaleY: 1,
            fontSize: nd.size,
            tracking: 0,
            fill: INK_COLOR,
            textAlign: 'center',
            rtl: true,
          });
        }
        cursorRight -= uw + computedTracking;
      }
    } else {
      runs.push({
        text: lineText,
        x: leftX,
        y,
        angle: 0,
        scaleX: 1,
        scaleY: 1,
        fontSize: nd.size,
        tracking: computedTracking,
        fill: INK_COLOR,
        textAlign: 'left',
        rtl: false,
      });
    }

    guides.push({ kind: 'line', x1: leftX, y1: y, x2: rightX, y2: y, style: 'baseline' });
  });

  const computedTrackingPx = Number(firstTrackingPx.toFixed(2));
  const computedTrackingEm = Number((firstTrackingPx / nd.size).toFixed(3));

  return {
    runs,
    blocks: [],
    guides,
    overflow: measurePx > CONTENT_WIDTH + 40 || totalHeight > CONTENT_HEIGHT + 24,
    computedTrackingPx,
    computedTrackingEm,
    measurePx,
    angleDeg: 0,
    lineCount: lines.length,
  };
}

function layoutTowerEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const items = words.length > 0 ? words : [text];
  const towerW = nd.towerWidth;
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;

  const sized = items.map((word) => {
    const baseWidth = Math.max(1, measure(word, 100));
    const opticalSize = Math.max(16, Math.min(136, (towerW / baseWidth) * 100));
    return { word, fontSize: opticalSize };
  });

  const lineGap = Math.max(0.85, Math.min(1.15, nd.leading * 0.88));
  let totalH = sized.reduce((sum, item) => sum + item.fontSize * lineGap, 0);
  const maxH = CONTENT_HEIGHT - 12;
  const scaleDown = totalH > maxH ? maxH / totalH : 1;
  totalH *= scaleDown;

  let cursorY = cy - totalH / 2;
  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [
    { kind: 'line', x1: cx - towerW / 2, y1: SHEET_INSET, x2: cx - towerW / 2, y2: SHEET_HEIGHT - SHEET_INSET, style: 'rule' },
    { kind: 'line', x1: cx + towerW / 2, y1: SHEET_INSET, x2: cx + towerW / 2, y2: SHEET_HEIGHT - SHEET_INSET, style: 'rule' },
  ];

  for (const item of sized) {
    const fontSize = Math.max(12, item.fontSize * scaleDown);
    const stepH = fontSize * lineGap;
    const baselineY = cursorY + fontSize * 0.82;
    runs.push({
      text: item.word,
      x: cx,
      y: baselineY,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      fontSize,
      tracking: rtl ? 0 : nd.tracking,
      fill: INK_COLOR,
      textAlign: 'center',
      rtl,
    });
    guides.push({ kind: 'line', x1: cx - towerW / 2, y1: baselineY, x2: cx + towerW / 2, y2: baselineY, style: 'baseline' });
    cursorY += stepH;
  }

  return {
    runs,
    blocks: [],
    guides,
    overflow: towerW > CONTENT_WIDTH + 40,
    angleDeg: 0,
    lineCount: sized.length,
  };
}

function layoutCutupEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const items = words.length > 0 ? words : [text];
  const cols = Math.max(2, Math.min(6, Math.round(nd.cutupCols)));
  const step = nd.cutupStep;
  const colW = CONTENT_WIDTH / cols;
  const rows = Math.ceil(items.length / cols);
  const cellSize = Math.min(nd.size, Math.max(18, colW * 0.42));
  const rowH = Math.max(cellSize * 1.4, (CONTENT_HEIGHT - step) / Math.max(1, rows));

  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [];

  for (let c = 0; c <= cols; c += 1) {
    const gx = SHEET_INSET + c * colW;
    guides.push({ kind: 'line', x1: gx, y1: SHEET_INSET, x2: gx, y2: SHEET_HEIGHT - SHEET_INSET, style: 'rule' });
  }

  items.forEach((word, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const isRotated = col % 2 === 1;
    const halfDrop = col % 2 === 1 ? step : 0;
    const x = SHEET_INSET + col * colW + colW / 2 + nd.offsetX * 0.3;
    const y = SHEET_INSET + row * rowH + rowH * 0.48 + halfDrop + nd.offsetY * 0.3;
    const w = measure(word, cellSize);
    const fitScale = w > colW * 0.92 && !isRotated ? (colW * 0.92) / w : 1;

    runs.push({
      text: word,
      x,
      y,
      angle: isRotated ? -Math.PI / 2 : 0,
      scaleX: fitScale,
      scaleY: fitScale,
      fontSize: cellSize,
      tracking: rtl ? 0 : nd.tracking * 0.5,
      fill: isRotated ? ACCENT_COLOR : INK_COLOR,
      textAlign: 'center',
      rtl,
    });
  });

  return {
    runs,
    blocks: [],
    guides,
    overflow: rows * rowH + step > CONTENT_HEIGHT + 48,
    angleDeg: 90,
    lineCount: rows,
  };
}

function layoutRadialEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const flat = text.replace(/\r?\n/g, ' ').trim();
  const units = segmentUnits(flat, rtl);
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const baseRadius = nd.radialRadius;
  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [];
  const n = Math.max(1, units.length);

  if (nd.radialMode === 'spiral') {
    const turns = nd.spiralTurns;
    const totalAngle = turns * Math.PI * 2;
    const startR = Math.max(24, baseRadius * 0.28);
    const endR = baseRadius * 1.15;
    const points: { x: number; y: number }[] = [];
    for (let s = 0; s <= 64; s += 1) {
      const t = s / 64;
      const theta = degToRad(nd.angle - 90) + t * totalAngle;
      const r = startR + (endR - startR) * t;
      points.push({ x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r });
    }
    guides.push({ kind: 'polyline', points, style: 'baseline' });

    for (let i = 0; i < units.length; i += 1) {
      const unit = units[i];
      if (!unit.trim()) continue;
      const t = (rtl ? n - 1 - i : i) / Math.max(1, n - 1);
      const theta = degToRad(nd.angle - 90) + t * totalAngle;
      const r = startR + (endR - startR) * t;
      const scale = 0.65 + 0.45 * t;
      runs.push({
        text: unit,
        x: cx + Math.cos(theta) * r,
        y: cy + Math.sin(theta) * r,
        angle: theta + Math.PI / 2,
        scaleX: scale,
        scaleY: scale,
        fontSize: nd.size,
        tracking: 0,
        fill: INK_COLOR,
        textAlign: 'center',
        rtl,
      });
    }
    return {
      runs,
      blocks: [],
      guides,
      overflow: endR + nd.size > Math.min(CONTENT_WIDTH, CONTENT_HEIGHT) / 2 + 40,
      angleDeg: nd.angle,
      lineCount: turns,
    };
  }

  if (nd.radialMode === 'arc') {
    const spanRad = degToRad(nd.arcSpan);
    const startTheta = degToRad(nd.angle - 90) - spanRad / 2;
    guides.push({ kind: 'circle', cx, cy, r: baseRadius, style: 'baseline' });
    for (let i = 0; i < units.length; i += 1) {
      const unit = units[i];
      if (!unit.trim()) continue;
      const t = n > 1 ? (rtl ? n - 1 - i : i) / (n - 1) : 0.5;
      const theta = startTheta + t * spanRad;
      runs.push({
        text: unit,
        x: cx + Math.cos(theta) * baseRadius,
        y: cy + Math.sin(theta) * baseRadius,
        angle: theta + Math.PI / 2,
        scaleX: 1,
        scaleY: 1,
        fontSize: nd.size,
        tracking: 0,
        fill: INK_COLOR,
        textAlign: 'center',
        rtl,
      });
    }
    return {
      runs,
      blocks: [],
      guides,
      overflow: baseRadius + nd.size > Math.min(CONTENT_WIDTH, CONTENT_HEIGHT) / 2 + 40,
      angleDeg: nd.angle,
      lineCount: 1,
    };
  }

  // 'ring'
  guides.push({ kind: 'circle', cx, cy, r: baseRadius, style: 'baseline' });
  const step = (Math.PI * 2) / n;
  const startTheta = degToRad(nd.angle - 90);
  for (let i = 0; i < units.length; i += 1) {
    const unit = units[i];
    if (!unit.trim()) continue;
    const idx = rtl ? n - 1 - i : i;
    const theta = startTheta + idx * step;
    runs.push({
      text: unit,
      x: cx + Math.cos(theta) * baseRadius,
      y: cy + Math.sin(theta) * baseRadius,
      angle: theta + Math.PI / 2,
      scaleX: 1,
      scaleY: 1,
      fontSize: nd.size,
      tracking: 0,
      fill: INK_COLOR,
      textAlign: 'center',
      rtl,
    });
  }

  return {
    runs,
    blocks: [],
    guides,
    overflow: baseRadius + nd.size > Math.min(CONTENT_WIDTH, CONTENT_HEIGHT) / 2 + 40,
    angleDeg: nd.angle,
    lineCount: 1,
  };
}

function layoutMirrorEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const rawLines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const line1 = rawLines[0] ?? text;
  const line2Base = rawLines[1] ?? line1;
  const line2 = nd.mirrorReverse
    ? (rtl ? line2Base.split(/\s+/).reverse().join(' ') : Array.from(line2Base).reverse().join(''))
    : line2Base;

  const effectiveTracking = rtl ? 0 : nd.tracking;
  const w1 = measureTracked(line1, nd.size, effectiveTracking, rtl, measure);
  const w2 = measureTracked(line2, nd.size, effectiveTracking, rtl, measure);
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [];

  if (nd.mirrorAxis === 'horizontal') {
    const axisY = cy + nd.mirrorOffset;
    const gap = 16;
    runs.push({
      text: line1,
      x: cx - w1 / 2,
      y: axisY - gap,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      fontSize: nd.size,
      tracking: effectiveTracking,
      fill: INK_COLOR,
      textAlign: 'left',
      rtl,
    });
    runs.push({
      text: line2,
      x: cx - w2 / 2,
      y: axisY + gap,
      angle: 0,
      scaleX: 1,
      scaleY: -1,
      fontSize: nd.size,
      tracking: effectiveTracking,
      fill: ACCENT_COLOR,
      textAlign: 'left',
      rtl,
    });
    guides.push({ kind: 'line', x1: SHEET_INSET, y1: axisY, x2: SHEET_WIDTH - SHEET_INSET, y2: axisY, style: 'axis' });
    return {
      runs,
      blocks: [],
      guides,
      overflow: Math.max(w1, w2) > CONTENT_WIDTH + 20,
      angleDeg: 0,
      lineCount: 2,
    };
  }

  // 'vertical' axis
  const axisX = cx + nd.mirrorOffset;
  const gap = 22;
  runs.push({
    text: line1,
    x: axisX - gap - w1,
    y: cy + nd.size * 0.3,
    angle: 0,
    scaleX: 1,
    scaleY: 1,
    fontSize: nd.size,
    tracking: effectiveTracking,
    fill: INK_COLOR,
    textAlign: 'left',
    rtl,
  });
  const flipped = !nd.mirrorReverse;
  runs.push({
    text: line2,
    x: flipped ? axisX + gap + w2 : axisX + gap,
    y: cy + nd.size * 0.3,
    angle: 0,
    scaleX: flipped ? -1 : 1,
    scaleY: 1,
    fontSize: nd.size,
    tracking: effectiveTracking,
    fill: ACCENT_COLOR,
    textAlign: 'left',
    rtl,
  });
  guides.push({ kind: 'line', x1: axisX, y1: SHEET_INSET, x2: axisX, y2: SHEET_HEIGHT - SHEET_INSET, style: 'axis' });

  return {
    runs,
    blocks: [],
    guides,
    overflow: axisX - gap - w1 < SHEET_INSET - 20 || axisX + gap + w2 > SHEET_WIDTH - SHEET_INSET + 20,
    angleDeg: 0,
    lineCount: 2,
  };
}

function layoutChaosEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { seed: number; angleDeg: number; lineCount: number } {
  const rng = mulberry32(hashSeedWithText(nd.chaosSeed, text));
  const intensity = nd.chaosIntensity;
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const effectiveLines = lines.length > 0 ? lines : [text];
  const lineH = nd.size * nd.leading;
  const totalH = effectiveLines.length * lineH;
  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const startY = cy - totalH / 2 + nd.size * 0.72;
  const effectiveTracking = rtl ? 0 : nd.tracking;

  const runs: PositionedRun[] = [];
  const guides: LayoutGuide[] = [];
  let overflow = false;

  effectiveLines.forEach((lineText, rowIdx) => {
    const units = segmentUnits(lineText, rtl);
    const widths = units.map((u) => measure(u, nd.size));
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, units.length - 1) * effectiveTracking;
    if (totalW > CONTENT_WIDTH + 40) overflow = true;

    const baseY = startY + rowIdx * lineH;
    guides.push({ kind: 'line', x1: SHEET_INSET, y1: baseY, x2: SHEET_WIDTH - SHEET_INSET, y2: baseY, style: 'rule' });

    let cursor = cx - totalW / 2;
    const orderedUnits = rtl ? [...units].reverse() : units;
    const orderedWidths = rtl ? [...widths].reverse() : widths;

    for (let i = 0; i < orderedUnits.length; i += 1) {
      const unit = orderedUnits[i];
      const uw = orderedWidths[i];
      const dx = (rng() * 2 - 1) * 22 * intensity;
      const dy = (rng() * 2 - 1) * 28 * intensity;
      const dAngle = (rng() * 2 - 1) * 0.45 * intensity;
      const scale = 1 + (rng() * 2 - 1) * 0.35 * intensity;

      if (unit.trim()) {
        runs.push({
          text: unit,
          x: cursor + uw / 2 + dx,
          y: baseY + dy,
          angle: dAngle,
          scaleX: scale,
          scaleY: scale,
          fontSize: nd.size,
          tracking: 0,
          fill: i % 5 === 2 && intensity > 0.35 ? ACCENT_COLOR : INK_COLOR,
          textAlign: 'center',
          rtl,
        });
      }
      cursor += uw + effectiveTracking;
    }
  });

  return {
    runs,
    blocks: [],
    guides,
    overflow,
    seed: Math.round(nd.chaosSeed),
    angleDeg: nd.angle,
    lineCount: effectiveLines.length,
  };
}

function layoutKnockoutEngine(
  nd: NormalizedDesign,
  text: string,
  rtl: boolean,
  measure: MeasureFn,
): Pick<EngineLayout, 'runs' | 'blocks' | 'guides' | 'overflow'> & { angleDeg: number; lineCount: number } {
  const effectiveTracking = rtl ? 0 : nd.tracking;
  const pad = nd.knockoutPadding;
  const maxTextW = Math.max(120, CONTENT_WIDTH - pad * 2);
  const lines = wrapLines(text, nd.size, effectiveTracking, maxTextW, rtl, measure);
  const lineH = nd.size * nd.leading;
  const lineWidths = lines.map((l) => measureTracked(l, nd.size, effectiveTracking, rtl, measure));
  const boxW = Math.min(CONTENT_WIDTH, Math.max(120, Math.max(...lineWidths, 0) + pad * 2));
  const textHeight = (lines.length - 1) * lineH + nd.size * 0.94;
  const boxH = Math.max(nd.size + pad * 2, textHeight + pad * 2);

  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;
  const angleRad = degToRad(nd.angle);
  const blockFill = nd.knockoutStyle === 'accent' ? ACCENT_COLOR : INK_COLOR;

  const blocks: LayoutBlock[] = [
    {
      x: cx - boxW / 2,
      y: cy - boxH / 2,
      width: boxW,
      height: boxH,
      fill: blockFill,
      angle: angleRad,
      cx,
      cy,
      rx: 2,
    },
  ];

  const runs: PositionedRun[] = [];
  const startY = -textHeight / 2 + nd.size * 0.74;

  lines.forEach((lineText, idx) => {
    const w = lineWidths[idx];
    let localX = -w / 2;
    if (nd.align === 'left') localX = -(boxW / 2 - pad);
    else if (nd.align === 'right') localX = boxW / 2 - pad - w;
    const localY = startY + idx * lineH;

    const rx = cx + localX * Math.cos(angleRad) - localY * Math.sin(angleRad);
    const ry = cy + localX * Math.sin(angleRad) + localY * Math.cos(angleRad);

    runs.push({
      text: lineText,
      x: rx,
      y: ry,
      angle: angleRad,
      scaleX: 1,
      scaleY: 1,
      fontSize: nd.size,
      tracking: effectiveTracking,
      fill: PAPER_COLOR,
      textAlign: 'left',
      rtl,
    });
  });

  const guides: LayoutGuide[] = [
    { kind: 'rect', x: cx - boxW / 2, y: cy - boxH / 2, width: boxW, height: boxH, style: 'box' },
  ];

  return {
    runs,
    blocks,
    guides,
    overflow: boxW > CONTENT_WIDTH + 20 || boxH > CONTENT_HEIGHT + 20,
    angleDeg: nd.angle,
    lineCount: lines.length,
  };
}

export function computeEngineLayout(d: Design, measureFn?: MeasureFn): EngineLayout {
  const nd = normalizeDesign(d);
  const measure: MeasureFn = measureFn ?? estimateTextWidth;
  const transformed = applyCasing(nd.text, nd.casing);
  const rtl = nd.side === 'ar' || isArabicText(transformed);
  const copy = UI_COPY[nd.side];
  const engineLabel = copy.engines[nd.engine];
  const directionLabel = copy.directions[nd.direction];

  const cx = CENTER_X + nd.offsetX;
  const cy = CENTER_Y + nd.offsetY;

  let runs: PositionedRun[] = [];
  let blocks: LayoutBlock[] = [];
  let guides: LayoutGuide[] = [];
  let overflow = false;
  let angleDeg = nd.angle;
  let lineCount = 1;
  let computedTrackingPx: number | undefined;
  let computedTrackingEm: number | undefined;
  let measurePx: number | undefined;
  let seed: number | undefined;

  switch (nd.engine) {
    case 'wave': {
      const res = layoutWaveEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'squeeze': {
      const res = layoutSqueezeEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, computedTrackingPx, computedTrackingEm, measurePx, angleDeg, lineCount } = res);
      break;
    }
    case 'tower': {
      const res = layoutTowerEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'cutup': {
      const res = layoutCutupEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'radial': {
      const res = layoutRadialEngine(nd, transformed, rtl);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'mirror': {
      const res = layoutMirrorEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'chaos': {
      const res = layoutChaosEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, seed, angleDeg, lineCount } = res);
      break;
    }
    case 'knockout': {
      const res = layoutKnockoutEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
    case 'direction':
    default: {
      const res = layoutDirectionEngine(nd, transformed, rtl, measure);
      ({ runs, blocks, guides, overflow, angleDeg, lineCount } = res);
      break;
    }
  }

  const transforms = nd.itemTransforms;
  for (let i = 0; i < runs.length; i += 1) {
    const run = runs[i];
    run.id = run.id ?? `run-${i}`;
    if (run.width === undefined) {
      run.width = measureTracked(run.text, run.fontSize, run.tracking, run.rtl, measure);
    }
    if (run.height === undefined) {
      run.height = run.fontSize;
    }
    const itemT = transforms?.[run.id];
    if (itemT) {
      const dx = itemT.dx ?? 0;
      const dy = itemT.dy ?? 0;
      const dRad = degToRad(itemT.angle ?? 0);
      const localCenterX =
        run.textAlign === 'center'
          ? 0
          : run.textAlign === 'right'
            ? -(run.width * run.scaleX) / 2
            : (run.width * run.scaleX) / 2;
      const localCenterY = -(run.height * run.scaleY) * 0.35;
      const cos0 = Math.cos(run.angle);
      const sin0 = Math.sin(run.angle);
      const vcx = run.x + localCenterX * cos0 - localCenterY * sin0 + dx;
      const vcy = run.y + localCenterX * sin0 + localCenterY * cos0 + dy;
      const nextAngle = run.angle + dRad;
      const cos1 = Math.cos(nextAngle);
      const sin1 = Math.sin(nextAngle);
      run.x = vcx - (localCenterX * cos1 - localCenterY * sin1);
      run.y = vcy - (localCenterX * sin1 + localCenterY * cos1);
      run.angle = nextAngle;
    }
  }

  return {
    runs,
    blocks,
    guides,
    bounds: computeBoundsFromRuns(runs, blocks),
    telemetry: {
      engineLabel,
      directionLabel,
      ...(computedTrackingPx !== undefined ? { computedTrackingPx } : {}),
      ...(computedTrackingEm !== undefined ? { computedTrackingEm } : {}),
      ...(measurePx !== undefined ? { measurePx } : {}),
      ...(seed !== undefined ? { seed } : {}),
      angleDeg,
      lineCount,
    },
    handle: computeHandle(cx, cy, angleDeg),
    overflow,
  };
}

export function getRunFrame(run: PositionedRun): RunFrame {
  const width = Math.max(12, run.width ?? estimateTextWidth(run.text, run.fontSize));
  const height = Math.max(12, run.height ?? run.fontSize);
  const absSX = Math.abs(run.scaleX || 1);
  const absSY = Math.abs(run.scaleY || 1);
  const localCenterX =
    run.textAlign === 'center'
      ? 0
      : run.textAlign === 'right'
        ? -(width * run.scaleX) / 2
        : (width * run.scaleX) / 2;
  const localCenterY = -(height * run.scaleY) * 0.35;
  const cos = Math.cos(run.angle);
  const sin = Math.sin(run.angle);
  const cx = run.x + localCenterX * cos - localCenterY * sin;
  const cy = run.y + localCenterX * sin + localCenterY * cos;
  const halfW = (width * absSX) / 2;
  const halfH = (height * absSY) * 0.55;
  const leverDist = halfW + 28;
  return {
    cx,
    cy,
    halfW,
    halfH,
    angle: run.angle,
    hx: cx + cos * leverDist,
    hy: cy + sin * leverDist,
  };
}

export function hitTestRun(layout: EngineLayout | null | undefined, x: number, y: number): PositionedRun | null {
  if (!layout || !layout.runs.length) return null;
  for (let i = layout.runs.length - 1; i >= 0; i -= 1) {
    const run = layout.runs[i];
    if (!run.text || !run.text.trim()) continue;
    const frame = getRunFrame(run);
    const dx = x - frame.cx;
    const dy = y - frame.cy;
    const cos = Math.cos(-frame.angle);
    const sin = Math.sin(-frame.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    if (Math.abs(lx) <= frame.halfW + 10 && Math.abs(ly) <= frame.halfH + 10) {
      return run;
    }
  }
  return null;
}
