import { loadFont } from '../../shared/fonts';
import { normalizeDesign, type Design } from '../../shared/storage';
import {
  ACCENT_COLOR,
  computeEngineLayout,
  getResolvedWeight,
  getRunFrame,
  INK_COLOR,
  PAPER_COLOR,
  RULE_COLOR,
  SHEET_HEIGHT,
  SHEET_INSET,
  SHEET_WIDTH,
  type EngineLayout,
  type LayoutGuide,
  type PositionedRun,
} from './engines';

const CONTENT_WIDTH = SHEET_WIDTH - SHEET_INSET * 2;
const CONTENT_HEIGHT = SHEET_HEIGHT - SHEET_INSET * 2;

const paintTokens = new WeakMap<HTMLCanvasElement, number>();

function validateDesignBounds(d: Design): void {
  if (typeof d.text !== 'string' || d.text.length > 10_000) {
    throw new RangeError('Design text must be 10,000 characters or fewer.');
  }
  if (!Number.isFinite(d.size) || d.size < 12 || d.size > 180) {
    throw new RangeError('Type size must be between 12 and 180 px.');
  }
  if (!Number.isFinite(d.tracking) || d.tracking < -4 || d.tracking > 24) {
    throw new RangeError('Tracking must be between -4 and 24 px.');
  }
  if (!Number.isFinite(d.leading) || d.leading < 0.8 || d.leading > 2) {
    throw new RangeError('Leading must be between 0.8 and 2.');
  }
  if (!Number.isFinite(d.weight) || d.weight < 100 || d.weight > 900) {
    throw new RangeError('Font weight must be between 100 and 900.');
  }
}

function drawCropMarks(ctx: CanvasRenderingContext2D): void {
  if (typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' || typeof ctx.lineTo !== 'function' || typeof ctx.stroke !== 'function') {
    return;
  }
  const m = 12;
  const g = 6;
  const x0 = SHEET_INSET;
  const y0 = SHEET_INSET;
  const x1 = SHEET_WIDTH - SHEET_INSET;
  const y1 = SHEET_HEIGHT - SHEET_INSET;

  ctx.save();
  ctx.strokeStyle = RULE_COLOR;
  ctx.lineWidth = 1;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x0 - m - g, y0);
  ctx.lineTo(x0 - g, y0);
  ctx.moveTo(x0, y0 - m - g);
  ctx.lineTo(x0, y0 - g);
  // Top-right
  ctx.moveTo(x1 + g, y0);
  ctx.lineTo(x1 + m + g, y0);
  ctx.moveTo(x1, y0 - m - g);
  ctx.lineTo(x1, y0 - g);
  // Bottom-left
  ctx.moveTo(x0 - m - g, y1);
  ctx.lineTo(x0 - g, y1);
  ctx.moveTo(x0, y1 + g);
  ctx.lineTo(x0, y1 + m + g);
  // Bottom-right
  ctx.moveTo(x1 + g, y1);
  ctx.lineTo(x1 + m + g, y1);
  ctx.moveTo(x1, y1 + g);
  ctx.lineTo(x1, y1 + m + g);
  ctx.stroke();
  ctx.restore();
}

function drawGuideItem(ctx: CanvasRenderingContext2D, guide: LayoutGuide): void {
  if (typeof ctx.beginPath !== 'function' || typeof ctx.stroke !== 'function') return;

  ctx.save();
  ctx.lineWidth = 1;
  if (guide.style === 'baseline') {
    ctx.strokeStyle = 'rgba(255, 83, 37, 0.45)';
  } else if (guide.style === 'axis') {
    ctx.strokeStyle = ACCENT_COLOR;
    if (typeof ctx.setLineDash === 'function') ctx.setLineDash([5, 4]);
  } else if (guide.style === 'xheight') {
    ctx.strokeStyle = 'rgba(255, 83, 37, 0.3)';
    if (typeof ctx.setLineDash === 'function') ctx.setLineDash([3, 3]);
  } else {
    ctx.strokeStyle = RULE_COLOR;
  }

  if (guide.kind === 'line') {
    if (typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function') {
      ctx.beginPath();
      ctx.moveTo(guide.x1, guide.y1);
      ctx.lineTo(guide.x2, guide.y2);
      ctx.stroke();
    }
  } else if (guide.kind === 'circle') {
    if (typeof ctx.arc === 'function') {
      ctx.beginPath();
      ctx.arc(guide.cx, guide.cy, guide.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (guide.kind === 'polyline') {
    if (guide.points.length > 1 && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function') {
      ctx.beginPath();
      ctx.moveTo(guide.points[0].x, guide.points[0].y);
      for (let i = 1; i < guide.points.length; i += 1) {
        ctx.lineTo(guide.points[i].x, guide.points[i].y);
      }
      ctx.stroke();
    }
  } else if (guide.kind === 'rect') {
    if (typeof ctx.strokeRect === 'function') {
      ctx.strokeRect(guide.x, guide.y, guide.width, guide.height);
    }
  }
  ctx.restore();
}

function drawSpecimenGuides(ctx: CanvasRenderingContext2D, layout: EngineLayout): void {
  ctx.save();
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = RULE_COLOR;
    ctx.lineWidth = 1;
    ctx.strokeRect(SHEET_INSET + 0.5, SHEET_INSET + 0.5, CONTENT_WIDTH - 1, CONTENT_HEIGHT - 1);
  }
  for (const guide of layout.guides) {
    drawGuideItem(ctx, guide);
  }
  ctx.restore();
}

function formatTelemetryBar(d: Design, layout: EngineLayout): string {
  const nd = normalizeDesign(d);
  const edition = nd.edition || 'ED. 01';
  const parts = [
    edition,
    layout.telemetry.engineLabel.toUpperCase(),
    nd.engine === 'direction' ? layout.telemetry.directionLabel.toUpperCase() : null,
    layout.telemetry.computedTrackingPx !== undefined
      ? `TRK ${layout.telemetry.computedTrackingPx > 0 ? '+' : ''}${layout.telemetry.computedTrackingPx}PX (${layout.telemetry.computedTrackingEm}EM)`
      : null,
    layout.telemetry.seed !== undefined ? `SEED ${layout.telemetry.seed}` : null,
    `${Math.round(layout.telemetry.angleDeg)}°`,
  ].filter(Boolean);
  return parts.join('  //  ');
}

function drawSpecimenChrome(ctx: CanvasRenderingContext2D, d: Design, layout: EngineLayout): void {
  drawCropMarks(ctx);
  ctx.save();
  ctx.font = '600 9px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillStyle = '#6f6e68';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(formatTelemetryBar(d, layout), SHEET_INSET, SHEET_HEIGHT - 18);
  ctx.restore();
}

function drawRun(
  ctx: CanvasRenderingContext2D,
  run: PositionedRun,
  family: string,
  resolvedWeight: number,
): void {
  if (!run.text) return;
  ctx.save();
  if (typeof ctx.translate === 'function') ctx.translate(run.x, run.y);
  if (run.angle !== 0 && typeof ctx.rotate === 'function') ctx.rotate(run.angle);
  if ((run.scaleX !== 1 || run.scaleY !== 1) && typeof ctx.scale === 'function') {
    ctx.scale(run.scaleX, run.scaleY);
  }

  ctx.font = `${resolvedWeight} ${run.fontSize}px "${family}"`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = run.textAlign;
  ctx.fillStyle = run.fill;
  if ('direction' in ctx) {
    try {
      (ctx as CanvasRenderingContext2D & { direction: string }).direction = run.rtl ? 'rtl' : 'ltr';
    } catch {
      // Ignore readonly direction in minimal mocks
    }
  }

  const drawX = typeof ctx.translate === 'function' ? 0 : run.x;
  const drawY = typeof ctx.translate === 'function' ? 0 : run.y;

  if (run.tracking === 0 || run.rtl) {
    ctx.fillText(run.text, drawX, drawY);
  } else {
    const chars = Array.from(run.text);
    let totalW = 0;
    const widths = chars.map((ch) => {
      const w = ctx.measureText(ch).width;
      totalW += w;
      return w;
    });
    totalW += Math.max(0, chars.length - 1) * run.tracking;
    let cx = drawX;
    if (run.textAlign === 'center') cx = drawX - totalW / 2;
    else if (run.textAlign === 'right') cx = drawX - totalW;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i += 1) {
      ctx.fillText(chars[i], cx, drawY);
      cx += widths[i] + run.tracking;
    }
  }
  ctx.restore();
}

function drawSelectedRunFrame(ctx: CanvasRenderingContext2D, run: PositionedRun): void {
  if (
    typeof ctx.beginPath !== 'function' ||
    typeof ctx.moveTo !== 'function' ||
    typeof ctx.lineTo !== 'function' ||
    typeof ctx.stroke !== 'function' ||
    typeof ctx.arc !== 'function'
  ) {
    return;
  }
  const frame = getRunFrame(run);
  ctx.save();
  if (typeof ctx.translate === 'function') ctx.translate(frame.cx, frame.cy);
  if (frame.angle !== 0 && typeof ctx.rotate === 'function') ctx.rotate(frame.angle);
  ctx.strokeStyle = ACCENT_COLOR;
  ctx.lineWidth = 1.25;
  if (typeof ctx.setLineDash === 'function') ctx.setLineDash([4, 3]);
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeRect(-frame.halfW - 6, -frame.halfH - 4, (frame.halfW + 6) * 2, (frame.halfH + 4) * 2);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = ACCENT_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(frame.cx + Math.cos(frame.angle) * (frame.halfW + 6), frame.cy + Math.sin(frame.angle) * (frame.halfW + 6));
  ctx.lineTo(frame.hx, frame.hy);
  ctx.stroke();

  if (typeof ctx.fill === 'function') {
    ctx.fillStyle = ACCENT_COLOR;
    ctx.beginPath();
    ctx.arc(frame.hx, frame.hy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRotationHandle(ctx: CanvasRenderingContext2D, layout: EngineLayout): void {
  if (
    typeof ctx.beginPath !== 'function' ||
    typeof ctx.moveTo !== 'function' ||
    typeof ctx.lineTo !== 'function' ||
    typeof ctx.stroke !== 'function' ||
    typeof ctx.arc !== 'function'
  ) {
    return;
  }
  const { cx, cy, hx, hy } = layout.handle;
  ctx.save();
  ctx.strokeStyle = ACCENT_COLOR;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  if (typeof ctx.fill === 'function') {
    ctx.fillStyle = PAPER_COLOR;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ACCENT_COLOR;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderToCanvas(
  canvas: HTMLCanvasElement,
  d: Design,
  family: string,
  resolvedWeight: number,
  scale: number,
  includeGuides: boolean,
  showHandle: boolean,
  selectedRunId?: string | null,
): EngineLayout {
  const targetWidth = Math.round(SHEET_WIDTH * scale);
  const targetHeight = Math.round(SHEET_HEIGHT * scale);
  if (canvas.width !== targetWidth) canvas.width = targetWidth;
  if (canvas.height !== targetHeight) canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = PAPER_COLOR;
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  const measureFn = (text: string, fontSize: number): number => {
    ctx.font = `${resolvedWeight} ${fontSize}px "${family}"`;
    return ctx.measureText(text).width;
  };

  const layout = computeEngineLayout(d, measureFn);

  drawSpecimenChrome(ctx, d, layout);
  if (includeGuides) {
    drawSpecimenGuides(ctx, layout);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET_INSET, SHEET_INSET, CONTENT_WIDTH, CONTENT_HEIGHT);
  ctx.clip();

  for (const block of layout.blocks) {
    ctx.save();
    if (block.angle !== 0 && typeof ctx.translate === 'function' && typeof ctx.rotate === 'function') {
      ctx.translate(block.cx, block.cy);
      ctx.rotate(block.angle);
      ctx.fillStyle = block.fill;
      ctx.fillRect(-block.width / 2, -block.height / 2, block.width, block.height);
    } else {
      ctx.fillStyle = block.fill;
      ctx.fillRect(block.x, block.y, block.width, block.height);
    }
    ctx.restore();
  }

  for (const run of layout.runs) {
    drawRun(ctx, run, family, resolvedWeight);
  }
  ctx.restore();

  if (showHandle) {
    const selectedRun = selectedRunId ? layout.runs.find((r) => r.id === selectedRunId) : undefined;
    if (selectedRun) {
      drawSelectedRunFrame(ctx, selectedRun);
    } else {
      drawRotationHandle(ctx, layout);
    }
  }

  return layout;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getFontFormat(dataUrl: string): 'woff2' | 'opentype' | 'truetype' {
  if (dataUrl.startsWith('data:font/otf')) return 'opentype';
  if (dataUrl.startsWith('data:font/ttf')) return 'truetype';
  return 'woff2';
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSvgString(
  d: Design,
  family: string,
  dataUrl: string,
  weight: number,
  layout: EngineLayout,
): string {
  const format = getFontFormat(dataUrl);
  const safeFamily = escapeXml(family);
  const safeDataUrl = escapeXml(dataUrl);
  const fontFace = dataUrl
    ? `@font-face { font-family: '${safeFamily}'; src: url('${safeDataUrl}') format('${format}'); font-weight: ${weight}; font-style: normal; }`
    : '';

  const parts: string[] = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}" width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}">`,
    `<defs><style type="text/css">${fontFace}</style><clipPath id="specimen-clip"><rect x="${SHEET_INSET}" y="${SHEET_INSET}" width="${CONTENT_WIDTH}" height="${CONTENT_HEIGHT}"/></clipPath></defs>`,
    `<rect width="${SHEET_WIDTH}" height="${SHEET_HEIGHT}" fill="${PAPER_COLOR}"/>`,
  ];

  // Crop marks
  const m = 12;
  const g = 6;
  const x0 = SHEET_INSET;
  const y0 = SHEET_INSET;
  const x1 = SHEET_WIDTH - SHEET_INSET;
  const y1 = SHEET_HEIGHT - SHEET_INSET;
  const cropPath = [
    `M${x0 - m - g} ${y0}H${x0 - g}M${x0} ${y0 - m - g}V${y0 - g}`,
    `M${x1 + g} ${y0}H${x1 + m + g}M${x1} ${y0 - m - g}V${y0 - g}`,
    `M${x0 - m - g} ${y1}H${x0 - g}M${x0} ${y1 + g}V${y1 + m + g}`,
    `M${x1 + g} ${y1}H${x1 + m + g}M${x1} ${y1 + g}V${y1 + m + g}`,
  ].join('');
  parts.push(`<path d="${cropPath}" stroke="${RULE_COLOR}" stroke-width="1" fill="none"/>`);

  // Telemetry bar
  parts.push(
    `<text x="${SHEET_INSET}" y="${SHEET_HEIGHT - 18}" fill="#6f6e68" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="9" font-weight="600">${escapeXml(formatTelemetryBar(d, layout))}</text>`,
  );

  // Guides if enabled
  if (d.guides) {
    parts.push(`<rect x="${SHEET_INSET}" y="${SHEET_INSET}" width="${CONTENT_WIDTH}" height="${CONTENT_HEIGHT}" fill="none" stroke="${RULE_COLOR}" stroke-width="1"/>`);
    for (const guide of layout.guides) {
      const stroke = guide.style === 'axis' ? ACCENT_COLOR : guide.style === 'baseline' ? 'rgba(255,83,37,0.45)' : RULE_COLOR;
      const dash = guide.style === 'axis' ? ' stroke-dasharray="5 4"' : '';
      if (guide.kind === 'line') {
        parts.push(`<line x1="${guide.x1.toFixed(1)}" y1="${guide.y1.toFixed(1)}" x2="${guide.x2.toFixed(1)}" y2="${guide.y2.toFixed(1)}" stroke="${stroke}" stroke-width="1"${dash}/>`);
      } else if (guide.kind === 'circle') {
        parts.push(`<circle cx="${guide.cx.toFixed(1)}" cy="${guide.cy.toFixed(1)}" r="${guide.r.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1"/>`);
      } else if (guide.kind === 'polyline' && guide.points.length > 1) {
        const pts = guide.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        parts.push(`<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="1"/>`);
      } else if (guide.kind === 'rect') {
        parts.push(`<rect x="${guide.x.toFixed(1)}" y="${guide.y.toFixed(1)}" width="${guide.width.toFixed(1)}" height="${guide.height.toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1"/>`);
      }
    }
  }

  parts.push('<g clip-path="url(#specimen-clip)">');

  for (const b of layout.blocks) {
    const deg = ((b.angle * 180) / Math.PI).toFixed(2);
    const transform = b.angle !== 0 ? ` transform="rotate(${deg} ${b.cx.toFixed(1)} ${b.cy.toFixed(1)})"` : '';
    const rx = b.rx ? ` rx="${b.rx}"` : '';
    parts.push(
      `<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.width.toFixed(1)}" height="${b.height.toFixed(1)}" fill="${b.fill}"${rx}${transform}/>`,
    );
  }

  for (const run of layout.runs) {
    if (!run.text) continue;
    const deg = ((run.angle * 180) / Math.PI).toFixed(2);
    const anchor = run.textAlign === 'center'
      ? 'middle'
      : run.rtl
        ? (run.textAlign === 'left' ? 'end' : 'start')
        : (run.textAlign === 'right' ? 'end' : 'start');
    const hasScale = run.scaleX !== 1 || run.scaleY !== 1;
    const scaleStr = hasScale ? ` scale(${run.scaleX.toFixed(3)} ${run.scaleY.toFixed(3)})` : '';
    const rotStr = run.angle !== 0 ? ` rotate(${deg})` : '';
    const transform = `translate(${run.x.toFixed(2)} ${run.y.toFixed(2)})${rotStr}${scaleStr}`;
    const trackingAttr = run.tracking !== 0 && !run.rtl ? ` letter-spacing="${run.tracking.toFixed(2)}px"` : '';
    const rtlAttr = run.rtl ? ` direction="rtl" unicode-bidi="plaintext"` : '';
    parts.push(
      `<text transform="${transform}" fill="${run.fill}" font-family="'${safeFamily}', sans-serif" font-size="${run.fontSize.toFixed(1)}" font-weight="${weight}" text-anchor="${anchor}"${trackingAttr}${rtlAttr} xml:space="preserve">${escapeXml(run.text)}</text>`,
    );
  }

  parts.push('</g></svg>');
  return parts.join('\n');
}

export async function paint(
  canvas: HTMLCanvasElement,
  d: Design,
  opts?: { showHandle?: boolean; selectedRunId?: string | null },
): Promise<EngineLayout> {
  validateDesignBounds(d);
  const token = (paintTokens.get(canvas) ?? 0) + 1;
  paintTokens.set(canvas, token);

  const loaded = await loadFont(d.font, d.weight).catch(() => ({ family: 'Arial', dataUrl: '' }));
  if (paintTokens.get(canvas) !== token) {
    return computeEngineLayout(d);
  }

  const resolvedWeight = getResolvedWeight(d.font, d.weight);
  const dpr = typeof window !== 'undefined'
    ? Math.max(1, Math.min(window.devicePixelRatio || 1, 2))
    : 1;

  return renderToCanvas(
    canvas,
    d,
    loaded.family,
    resolvedWeight,
    dpr,
    d.guides,
    Boolean(opts?.showHandle),
    opts?.selectedRunId ?? null,
  );
}

export async function download(d: Design, format: 'svg' | 'png'): Promise<void> {
  validateDesignBounds(d);
  const loaded = d.font.startsWith('local-')
    ? await loadFont(d.font, d.weight)
    : await loadFont(d.font, d.weight).catch(() => ({ family: 'Arial', dataUrl: '' }));
  const resolvedWeight = getResolvedWeight(d.font, d.weight);

  const offscreen = document.createElement('canvas');
  const layout = renderToCanvas(offscreen, d, loaded.family, resolvedWeight, 2, d.guides, false, null);

  if (format === 'png') {
    const blob = await new Promise<Blob>((resolve, reject) => {
      offscreen.toBlob((result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode PNG export.'));
      }, 'image/png');
    });
    triggerBlobDownload(blob, 'typolab-sheet.png');
    return;
  }

  const svgText = buildSvgString(d, loaded.family, loaded.dataUrl, resolvedWeight, layout);
  const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, 'typolab-sheet.svg');
}
