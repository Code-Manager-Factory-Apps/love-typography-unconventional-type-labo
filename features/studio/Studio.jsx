import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { checkEntitlement, requestUpgrade } from '../../shared/entitlements.ts';
import { fonts, fontsForScript, uploadFont } from '../../shared/fonts.ts';
import { isArabicText, UI_COPY, useSide } from '../../shared/lang.ts';
import { ENGINE_IDS, saveBoard, useProgress } from '../../shared/storage.ts';
import { useFontFamily } from '../../shared/useFontFamily.js';
import DirectionDial from './DirectionDial.jsx';
import { getRunFrame, hitTestRun, SHEET_HEIGHT, SHEET_WIDTH } from './engines.ts';
import { glyphsForSide, glyphName } from './glyphs.ts';
import { applyDirectionStop, getDefaultDesign } from './presets.ts';
import PresetStrip from './PresetStrip.jsx';
import { download, paint } from './render.ts';
import './studio.css';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function readRemixDesign() {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem('typolab.remix');
    if (!raw) return null;
    sessionStorage.removeItem('typolab.remix');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.text === 'string') return parsed;
  } catch {
    // Ignore storage/parse errors and fall back to default design.
  }
  return null;
}

function sheetPoint(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: SHEET_WIDTH / 2, y: SHEET_HEIGHT / 2 };
  return {
    x: ((event.clientX - rect.left) / rect.width) * SHEET_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * SHEET_HEIGHT,
  };
}

function normalizeDeltaDeg(deg) {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

export default function Studio({ boardId }) {
  const side = useSide();
  const copy = UI_COPY[side];
  const progress = useProgress();
  const savedBoard = boardId ? progress.boards.find((board) => board.id === boardId) : null;

  const [design, setDesign] = useState(() => savedBoard?.design ?? readRemixDesign() ?? getDefaultDesign(side));
  const [tab, setTab] = useState('type');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [overflow, setOverflow] = useState(false);
  const [telemetry, setTelemetry] = useState(null);
  const [activeGlyph, setActiveGlyph] = useState(side === 'ar' ? 'ا' : 'A');
  const [dragging, setDragging] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(null);

  const canvasRef = useRef(null);
  const textareaRef = useRef(null);
  const fileRef = useRef(null);
  const layoutRef = useRef(null);
  const prevSideRef = useRef(side);
  const designRef = useRef(design);
  const draftsRef = useRef({ en: null, ar: null });
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const rangeRef = useRef({ start: design.text.length, end: design.text.length });

  designRef.current = design;

  const scriptFonts = useMemo(() => {
    const primary = fontsForScript(side);
    const ids = new Set(primary.map((f) => f.id));
    const extras = fonts.filter((f) => !ids.has(f.id) && (f.id.startsWith('local-') || f.id === design.font));
    return [...primary, ...extras];
  }, [side, design.font]);

  const font = useMemo(() => fonts.find((entry) => entry.id === design.font), [design.font]);
  const family = useFontFamily(design.font, design.weight);
  const weights = font?.weights ?? [400];
  const missingLocal = design.font.startsWith('local-') && !font;
  const activeGlyphs = useMemo(() => glyphsForSide(side), [side]);
  const activeEngine = design.engine ?? 'direction';
  const activeDirection = design.direction ?? 'straight';

  useEffect(() => {
    if (!savedBoard) return;
    setDesign(savedBoard.design);
    setSelectedRunId(null);
    rangeRef.current = { start: savedBoard.design.text.length, end: savedBoard.design.text.length };
    setNotice(missingLocal ? 'This board used a local font. Reselect that font to continue.' : 'Board reopened.');
  }, [boardId]);

  useEffect(() => {
    if (prevSideRef.current === side) return;
    const previousSide = prevSideRef.current;
    prevSideRef.current = side;
    if (boardId && savedBoard) return;
    draftsRef.current[previousSide] = designRef.current;
    const next = draftsRef.current[side] ?? getDefaultDesign(side);
    setDesign(next);
    setSelectedRunId(null);
    rangeRef.current = { start: next.text.length, end: next.text.length };
    setActiveGlyph(side === 'ar' ? 'ا' : 'A');
    setNotice('');
  }, [side, boardId, savedBoard]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || missingLocal) return;
    let live = true;
    paint(canvas, design, { showHandle: true, selectedRunId })
      .then((layout) => {
        if (!live) return;
        layoutRef.current = layout;
        setTelemetry(layout.telemetry);
        setOverflow(Boolean(layout.overflow));
        if (selectedRunId && !layout.runs.some((r) => r.id === selectedRunId)) {
          setSelectedRunId(null);
        }
      })
      .catch((error) => {
        if (!live) return;
        setOverflow(error instanceof RangeError);
        if (!(error instanceof RangeError)) setNotice(error?.message || 'Could not render this font.');
      });
    return () => { live = false; };
  }, [design, missingLocal, selectedRunId]);

  const update = useCallback((key, value) => {
    setDesign((previous) => ({ ...previous, [key]: value }));
  }, []);

  const selectEngine = (engineId) => {
    setSelectedRunId(null);
    setDesign((previous) => {
      const next = { ...previous, engine: engineId, presetId: undefined, itemTransforms: undefined };
      if (engineId === 'radial') next.direction = 'radial';
      else if (engineId === 'mirror') next.direction = 'mirror';
      else if (engineId === 'chaos') next.direction = 'free';
      return next;
    });
  };

  const applyPreset = (preset) => {
    setSelectedRunId(null);
    setDesign({
      ...preset.design,
      edition: `${side.toUpperCase()} · ${preset.name}`,
    });
    rangeRef.current = { start: preset.design.text.length, end: preset.design.text.length };
    setNotice('');
  };

  const onCanvasPointerDown = (event) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    event.preventDefault();
    try {
      canvas.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore synthetic pointer capture errors.
    }
    const pt = sheetPoint(event, canvas);
    pointersRef.current.set(event.pointerId, pt);
    setDragging(true);

    if (pointersRef.current.size === 1) {
      const layout = layoutRef.current;
      const selectedRun = selectedRunId && layout
        ? layout.runs.find((r) => r.id === selectedRunId)
        : null;
      const hit = hitTestRun(layout, pt.x, pt.y);

      if (selectedRun) {
        const frame = getRunFrame(selectedRun);
        const distToItemHandle = Math.hypot(pt.x - frame.hx, pt.y - frame.hy);
        const existing = design.itemTransforms?.[selectedRun.id] ?? {};
        if (event.shiftKey || distToItemHandle <= 32) {
          const startPointerAngle = (Math.atan2(pt.y - frame.cy, pt.x - frame.cx) * 180) / Math.PI;
          gestureRef.current = {
            mode: 'rotate-item',
            runId: selectedRun.id,
            startPt: pt,
            startItemAngle: existing.angle ?? 0,
            startPointerAngle,
            cx: frame.cx,
            cy: frame.cy,
            moved: false,
          };
          return;
        }
        if (hit && hit.id === selectedRun.id) {
          gestureRef.current = {
            mode: 'move-item',
            runId: selectedRun.id,
            startPt: pt,
            startDx: existing.dx ?? 0,
            startDy: existing.dy ?? 0,
            clickedRunId: selectedRun.id,
            moved: false,
          };
          return;
        }
      }

      const handle = layout?.handle ?? { cx: SHEET_WIDTH / 2, cy: SHEET_HEIGHT / 2, hx: SHEET_WIDTH / 2 + 80, hy: SHEET_HEIGHT / 2 };
      const distToHandle = Math.hypot(pt.x - handle.hx, pt.y - handle.hy);
      const isRotate = event.shiftKey || distToHandle <= 32;
      const startPointerAngle = (Math.atan2(pt.y - handle.cy, pt.x - handle.cx) * 180) / Math.PI;
      gestureRef.current = {
        mode: isRotate ? 'rotate' : 'move',
        startPt: pt,
        startOffsetX: design.offsetX ?? 0,
        startOffsetY: design.offsetY ?? 0,
        startAngle: design.angle ?? 0,
        startPointerAngle,
        cx: handle.cx,
        cy: handle.cy,
        clickedRunId: hit?.id ?? null,
        moved: false,
      };
    } else if (pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const theta = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      gestureRef.current = {
        mode: 'pinch',
        startDist: dist,
        startTheta: theta,
        startSize: design.size,
        startAngle: design.angle ?? 0,
        moved: true,
      };
    }
  };

  const onCanvasPointerMove = (event) => {
    const canvas = canvasRef.current;
    if (!canvas || !pointersRef.current.has(event.pointerId)) return;
    const pt = sheetPoint(event, canvas);
    pointersRef.current.set(event.pointerId, pt);
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (gesture.startPt && Math.hypot(pt.x - gesture.startPt.x, pt.y - gesture.startPt.y) > 4) {
      gesture.moved = true;
    }

    if (gesture.mode === 'move-item' && pointersRef.current.size === 1) {
      const dx = Math.round(clamp(gesture.startDx + (pt.x - gesture.startPt.x), -400, 400));
      const dy = Math.round(clamp(gesture.startDy + (pt.y - gesture.startPt.y), -300, 300));
      setDesign((prev) => ({
        ...prev,
        itemTransforms: {
          ...(prev.itemTransforms ?? {}),
          [gesture.runId]: {
            ...(prev.itemTransforms?.[gesture.runId] ?? {}),
            dx,
            dy,
          },
        },
      }));
    } else if (gesture.mode === 'rotate-item' && pointersRef.current.size === 1) {
      const pointerAngle = (Math.atan2(pt.y - gesture.cy, pt.x - gesture.cx) * 180) / Math.PI;
      const delta = normalizeDeltaDeg(pointerAngle - gesture.startPointerAngle);
      const nextItemAngle = Math.round(clamp(gesture.startItemAngle + delta, -180, 180));
      setDesign((prev) => ({
        ...prev,
        itemTransforms: {
          ...(prev.itemTransforms ?? {}),
          [gesture.runId]: {
            ...(prev.itemTransforms?.[gesture.runId] ?? {}),
            angle: nextItemAngle,
          },
        },
      }));
    } else if (gesture.mode === 'move' && pointersRef.current.size === 1) {
      const dx = pt.x - gesture.startPt.x;
      const dy = pt.y - gesture.startPt.y;
      setDesign((prev) => ({
        ...prev,
        offsetX: Math.round(clamp(gesture.startOffsetX + dx, -400, 400)),
        offsetY: Math.round(clamp(gesture.startOffsetY + dy, -300, 300)),
      }));
    } else if (gesture.mode === 'rotate' && pointersRef.current.size === 1) {
      const pointerAngle = (Math.atan2(pt.y - gesture.cy, pt.x - gesture.cx) * 180) / Math.PI;
      const delta = normalizeDeltaDeg(pointerAngle - gesture.startPointerAngle);
      setDesign((prev) => ({
        ...prev,
        angle: Math.round(clamp(gesture.startAngle + delta, -180, 180)),
        direction: (prev.direction ?? 'straight') === 'straight' ? 'angled' : prev.direction,
      }));
    } else if (gesture.mode === 'pinch' && pointersRef.current.size === 2) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const theta = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      const nextSize = Math.round(clamp(gesture.startSize * (dist / gesture.startDist), 12, 180));
      const deltaTheta = normalizeDeltaDeg(theta - gesture.startTheta);
      const nextAngle = Math.round(clamp(gesture.startAngle + deltaTheta, -180, 180));
      setDesign((prev) => ({
        ...prev,
        size: nextSize,
        angle: nextAngle,
        direction: (prev.direction ?? 'straight') === 'straight' && Math.abs(deltaTheta) > 2 ? 'angled' : prev.direction,
      }));
    }
  };

  const onCanvasPointerEnd = (event) => {
    const gesture = gestureRef.current;
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size === 0) {
      if (gesture && !gesture.moved && (gesture.mode === 'move' || gesture.mode === 'move-item')) {
        setSelectedRunId(gesture.clickedRunId ?? null);
      }
      gestureRef.current = null;
      setDragging(false);
    } else if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      gestureRef.current = {
        mode: 'move',
        startPt: remaining,
        startOffsetX: design.offsetX ?? 0,
        startOffsetY: design.offsetY ?? 0,
        startAngle: design.angle ?? 0,
        startPointerAngle: 0,
        cx: SHEET_WIDTH / 2,
        cy: SHEET_HEIGHT / 2,
        moved: true,
      };
    }
  };

  const rememberSelection = () => {
    const input = textareaRef.current;
    if (input) {
      rangeRef.current = { start: input.selectionStart, end: input.selectionEnd };
      const selected = design.text.slice(input.selectionStart, input.selectionEnd);
      if (Array.from(selected).length === 1) setActiveGlyph(selected);
    }
  };

  const insertGlyph = (glyph) => {
    const input = textareaRef.current;
    const start = Math.min(rangeRef.current.start, design.text.length);
    const end = Math.min(rangeRef.current.end, design.text.length);
    const nextText = design.text.slice(0, start) + glyph + design.text.slice(end);
    if (nextText.length > 10000) {
      setNotice('Select text to replace or delete characters before inserting more. The limit is 10,000.');
      return;
    }
    const caret = start + glyph.length;
    update('text', nextText);
    rangeRef.current = { start: caret, end: caret };
    setActiveGlyph(glyph);
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(caret, caret); });
  };

  const gated = (key, action) => {
    if (!checkEntitlement(key)) { requestUpgrade(); return; }
    action();
  };

  const exportAs = (format) => gated('studio.export', async () => {
    setBusy(`Preparing ${format.toUpperCase()}…`); setNotice('');
    try { await download(design, format); setNotice(`${format.toUpperCase()} downloaded.`); }
    catch (error) { setNotice(error?.message || 'Export failed.'); }
    finally { setBusy(''); }
  });

  const chooseFont = async (file) => {
    if (!file) return;
    gated('studio.uploadFont', async () => {
      setBusy('Loading local font…'); setNotice('');
      try {
        const id = await uploadFont(file);
        setDesign((previous) => ({ ...previous, font: id, weight: 400 }));
        setNotice(`${file.name} loaded on this device.`);
      } catch (error) { setNotice(error?.message || 'Font could not be loaded.'); }
      finally { setBusy(''); if (fileRef.current) fileRef.current.value = ''; }
    });
  };

  const save = () => {
    try { saveBoard(design); setNotice('Saved to your board.'); }
    catch (error) { setNotice(error?.message || 'Could not save this board.'); }
  };

  const textIsArabic = isArabicText(design.text) || side === 'ar';
  const editionLabel = design.edition || (side === 'ar' ? 'AR · 01' : 'EN · 01');
  const angleReadout = Math.round(telemetry?.angleDeg ?? design.angle ?? 0);
  const selectedRun = selectedRunId ? layoutRef.current?.runs?.find((r) => r.id === selectedRunId) : null;

  const resetSelectedItem = () => {
    if (!selectedRunId) return;
    setDesign((prev) => {
      if (!prev.itemTransforms?.[selectedRunId]) return prev;
      const nextTransforms = { ...prev.itemTransforms };
      delete nextTransforms[selectedRunId];
      return {
        ...prev,
        itemTransforms: Object.keys(nextTransforms).length > 0 ? nextTransforms : undefined,
      };
    });
  };

  return (
    <section id="studio" aria-labelledby="studio-title">
      <header className="studio-heading">
        <div>
          <p className="kicker">{side === 'ar' ? 'مختبر الحروف / ٠١' : 'Foundry Specimen Lab / 01'}</p>
          <h1 id="studio-title">{side === 'ar' ? 'مختبر التايبوغرافي' : 'The type laboratory'}<span>.</span></h1>
        </div>
        <button type="button" className="btn studio-save" onClick={save}>
          {side === 'ar' ? 'حفظ اللوحة' : 'Save to my board'} <span aria-hidden="true">↗</span>
        </button>
      </header>

      <PresetStrip side={side} activePresetId={design.presetId} onSelect={applyPreset} />

      <div className="studio-layout">
        <div className="studio-workspace">
          <div className="studio-sheet-wrap">
            <div className="studio-sheet" aria-label="Live typography sheet">
              <canvas
                ref={canvasRef}
                className={`studio-canvas${dragging ? ' is-dragging' : ''}`}
                style={{ touchAction: 'none' }}
                aria-label="Rendered typography specimen. Drag to move, drag lever or Shift+drag to rotate, pinch to resize."
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerEnd}
                onPointerCancel={onCanvasPointerEnd}
                onDoubleClick={() => {
                  if (selectedRunId) {
                    resetSelectedItem();
                  } else {
                    setDesign((prev) => ({ ...prev, offsetX: 0, offsetY: 0, itemTransforms: undefined }));
                  }
                }}
              />
              {missingLocal && (
                <div className="studio-missing-font">
                  <b>Local font unavailable</b>
                  <span>Reselect the font file to restore this board’s appearance.</span>
                  <button type="button" onClick={() => fileRef.current?.click()}>Reselect font</button>
                </div>
              )}
              {overflow && <span className="studio-clipped">Clipped to sheet · reduce size or text</span>}
            </div>
            <div className="studio-sheet-caption">
              <span>SPECIMEN / {editionLabel} · 800 × 500</span>
              <span>
                {telemetry?.engineLabel ?? copy.engines[activeEngine]} · {telemetry?.directionLabel ?? copy.directions[activeDirection]} · {angleReadout}° · {design.font}
                {family === 'Arial' && !missingLocal && ' · Fallback'}
              </span>
            </div>
          </div>

          <div className="studio-lab-bar">
            <div className="studio-dial-panel">
              <DirectionDial
                direction={activeDirection}
                dialAngle={design.dialAngle ?? 0}
                side={side}
                onChange={(nextDir, nextAngle) => setDesign((prev) => applyDirectionStop(prev, nextDir, nextAngle))}
              />
              <div className="studio-dial-meta">
                <span className="kicker">{side === 'ar' ? 'قرص الاتجاه' : 'Direction Dial'}</span>
                <strong>{copy.directions[activeDirection]}</strong>
                <span className="studio-dial-readout">
                  {angleReadout}° · X {Math.round(design.offsetX ?? 0)} · Y {Math.round(design.offsetY ?? 0)}
                </span>
                <p className="studio-drag-hint">
                  {selectedRun
                    ? (side === 'ar'
                      ? `محدد: «${selectedRun.text}» — اسحب للتحريك أو أدر المقبض`
                      : `Selected “${selectedRun.text}” · drag to move, lever to rotate`)
                    : (side === 'ar'
                      ? 'اسحب النص للتحريك، انقر كلمة لتحديدها، واسحب المقبض للتدوير'
                      : 'Drag to move · tap a word to select it · lever or pinch to tilt & scale')}
                </p>
                {selectedRun && (
                  <div className="studio-readout-row">
                    <button type="button" className="studio-quiet-button" onClick={resetSelectedItem}>
                      {side === 'ar' ? 'إعادة الكلمة' : 'Reset word'}
                    </button>
                    <button type="button" className="studio-quiet-button" onClick={() => setSelectedRunId(null)}>
                      {side === 'ar' ? 'الكل' : 'All type'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="studio-engines-panel">
              <div className="studio-engine-strip" role="group" aria-label={side === 'ar' ? 'المحركات التايبوغرافية' : 'Typographic engines'}>
                {(['direction', ...ENGINE_IDS]).map((engineId) => (
                  <button
                    key={engineId}
                    type="button"
                    className={`studio-engine-btn${activeEngine === engineId ? ' is-active' : ''}`}
                    aria-pressed={activeEngine === engineId}
                    onClick={() => selectEngine(engineId)}
                  >
                    {copy.engines[engineId]}
                  </button>
                ))}
              </div>

              <div className="studio-engine-controls">
                {activeEngine === 'direction' && (
                  <>
                    <label className="studio-field">
                      <span>{side === 'ar' ? 'الزاوية' : 'Angle'} <b>{Math.round(design.angle ?? 0)}°</b></span>
                      <input type="range" min="-180" max="180" step="1" value={design.angle ?? 0} onChange={(e) => update('angle', Number(e.target.value))} />
                    </label>
                    <div className="studio-readout-row">
                      <span>Offset ({Math.round(design.offsetX ?? 0)}, {Math.round(design.offsetY ?? 0)})</span>
                      {(design.offsetX || design.offsetY) ? (
                        <button type="button" className="studio-quiet-button" onClick={() => setDesign((p) => ({ ...p, offsetX: 0, offsetY: 0 }))}>Reset pos</button>
                      ) : null}
                    </div>
                  </>
                )}

                {activeEngine === 'wave' && (
                  <>
                    <label className="studio-field">
                      <span>Amplitude <b>{Math.round(design.waveAmplitude ?? 36)}px</b></span>
                      <input type="range" min="0" max="120" step="1" value={design.waveAmplitude ?? 36} onChange={(e) => update('waveAmplitude', Number(e.target.value))} />
                    </label>
                    <label className="studio-field">
                      <span>Wavelength <b>{Math.round(design.waveWavelength ?? 280)}px</b></span>
                      <input type="range" min="80" max="720" step="4" value={design.waveWavelength ?? 280} onChange={(e) => update('waveWavelength', Number(e.target.value))} />
                    </label>
                    <label className="studio-field">
                      <span>Phase <b>{Math.round(design.wavePhase ?? 0)}°</b></span>
                      <input type="range" min="0" max="360" step="2" value={design.wavePhase ?? 0} onChange={(e) => update('wavePhase', Number(e.target.value))} />
                    </label>
                  </>
                )}

                {activeEngine === 'squeeze' && (
                  <>
                    <label className="studio-field">
                      <span>Measure <b>{Math.round(design.squeezeMeasure ?? 520)}px</b></span>
                      <input type="range" min="200" max="700" step="5" value={design.squeezeMeasure ?? 520} onChange={(e) => update('squeezeMeasure', Number(e.target.value))} />
                    </label>
                    <div className="studio-readout-row">
                      <span>Applied tracking</span>
                      <b>
                        {telemetry?.computedTrackingPx !== undefined
                          ? `${telemetry.computedTrackingPx.toFixed(1)}px (${(telemetry.computedTrackingEm ?? 0).toFixed(3)}em)`
                          : '0.0px'}
                      </b>
                    </div>
                  </>
                )}

                {activeEngine === 'tower' && (
                  <label className="studio-field">
                    <span>Tower width <b>{Math.round(design.towerWidth ?? 520)}px</b></span>
                    <input type="range" min="200" max="700" step="5" value={design.towerWidth ?? 520} onChange={(e) => update('towerWidth', Number(e.target.value))} />
                  </label>
                )}

                {activeEngine === 'cutup' && (
                  <>
                    <label className="studio-field">
                      <span>Columns <b>{design.cutupCols ?? 3}</b></span>
                      <input type="range" min="2" max="6" step="1" value={design.cutupCols ?? 3} onChange={(e) => update('cutupCols', Number(e.target.value))} />
                    </label>
                    <label className="studio-field">
                      <span>Step <b>{Math.round(design.cutupStep ?? 48)}px</b></span>
                      <input type="range" min="16" max="120" step="2" value={design.cutupStep ?? 48} onChange={(e) => update('cutupStep', Number(e.target.value))} />
                    </label>
                  </>
                )}

                {activeEngine === 'radial' && (
                  <>
                    <div className="studio-segmented" role="group" aria-label="Radial mode">
                      {(['ring', 'spiral', 'arc']).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={(design.radialMode ?? 'ring') === mode ? 'is-active' : ''}
                          onClick={() => update('radialMode', mode)}
                        >
                          {mode[0].toUpperCase() + mode.slice(1)}
                        </button>
                      ))}
                    </div>
                    <label className="studio-field">
                      <span>Radius <b>{Math.round(design.radialRadius ?? 140)}px</b></span>
                      <input type="range" min="50" max="220" step="2" value={design.radialRadius ?? 140} onChange={(e) => update('radialRadius', Number(e.target.value))} />
                    </label>
                    {(design.radialMode ?? 'ring') === 'spiral' && (
                      <label className="studio-field">
                        <span>Turns <b>{(design.spiralTurns ?? 2).toFixed(1)}</b></span>
                        <input type="range" min="1" max="4" step="0.25" value={design.spiralTurns ?? 2} onChange={(e) => update('spiralTurns', Number(e.target.value))} />
                      </label>
                    )}
                    {(design.radialMode ?? 'ring') === 'arc' && (
                      <label className="studio-field">
                        <span>Arc span <b>{Math.round(design.arcSpan ?? 180)}°</b></span>
                        <input type="range" min="45" max="320" step="5" value={design.arcSpan ?? 180} onChange={(e) => update('arcSpan', Number(e.target.value))} />
                      </label>
                    )}
                  </>
                )}

                {activeEngine === 'mirror' && (
                  <>
                    <div className="studio-segmented" role="group" aria-label="Mirror axis">
                      {(['vertical', 'horizontal']).map((axis) => (
                        <button
                          key={axis}
                          type="button"
                          className={(design.mirrorAxis ?? 'vertical') === axis ? 'is-active' : ''}
                          onClick={() => update('mirrorAxis', axis)}
                        >
                          {axis === 'vertical' ? 'Vertical axis' : 'Horizontal axis'}
                        </button>
                      ))}
                    </div>
                    <label className="studio-field">
                      <span>Axis offset <b>{Math.round(design.mirrorOffset ?? 0)}px</b></span>
                      <input type="range" min="-160" max="160" step="2" value={design.mirrorOffset ?? 0} onChange={(e) => update('mirrorOffset', Number(e.target.value))} />
                    </label>
                    <label className="studio-toggle">
                      <input type="checkbox" checked={design.mirrorReverse ?? true} onChange={(e) => update('mirrorReverse', e.target.checked)} />
                      <span>Reverse reflected line</span>
                    </label>
                  </>
                )}

                {activeEngine === 'chaos' && (
                  <>
                    <div className="studio-readout-row">
                      <span>Seed <b>#{Math.round(design.chaosSeed ?? 42)}</b></span>
                      <button
                        type="button"
                        className="studio-quiet-button"
                        onClick={() => update('chaosSeed', Math.floor(Math.random() * 99999))}
                      >
                        Roll Seed
                      </button>
                    </div>
                    <label className="studio-field">
                      <span>Intensity <b>{Math.round((design.chaosIntensity ?? 0.6) * 100)}%</b></span>
                      <input type="range" min="0" max="1" step="0.02" value={design.chaosIntensity ?? 0.6} onChange={(e) => update('chaosIntensity', Number(e.target.value))} />
                    </label>
                  </>
                )}

                {activeEngine === 'knockout' && (
                  <>
                    <div className="studio-segmented" role="group" aria-label="Knockout style">
                      {(['ink', 'accent']).map((style) => (
                        <button
                          key={style}
                          type="button"
                          className={(design.knockoutStyle ?? 'ink') === style ? 'is-active' : ''}
                          onClick={() => update('knockoutStyle', style)}
                        >
                          {style === 'ink' ? 'Ink block' : 'Accent block'}
                        </button>
                      ))}
                    </div>
                    <label className="studio-field">
                      <span>Padding <b>{Math.round(design.knockoutPadding ?? 18)}px</b></span>
                      <input type="range" min="4" max="48" step="1" value={design.knockoutPadding ?? 18} onChange={(e) => update('knockoutPadding', Number(e.target.value))} />
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="studio-editor">
            <label htmlFor="studio-text" className="studio-label">
              <span>{side === 'ar' ? 'النص' : 'Your text'}</span>
              <span>{design.text.length.toLocaleString()} / 10,000</span>
            </label>
            <textarea
              id="studio-text"
              ref={textareaRef}
              dir={textIsArabic ? 'rtl' : 'ltr'}
              value={design.text}
              maxLength={10000}
              onChange={(event) => {
                update('text', event.target.value);
                rangeRef.current = { start: event.target.selectionStart, end: event.target.selectionEnd };
              }}
              onSelect={rememberSelection}
              onKeyUp={rememberSelection}
              onMouseUp={rememberSelection}
              spellCheck="false"
            />
            <div className="studio-control-tabs" role="tablist" aria-label="Edit specimen">
              <button type="button" role="tab" aria-selected={tab === 'type'} onClick={() => setTab('type')}>Settings</button>
              <button type="button" role="tab" aria-selected={tab === 'glyphs'} onClick={() => setTab('glyphs')}>Glyphs</button>
            </div>
            <div hidden={tab !== 'type'} className="studio-settings" role="tabpanel">
              <label className="studio-field studio-family">
                <span>Family</span>
                <select
                  value={font ? design.font : ''}
                  onChange={(event) => {
                    const selected = fonts.find((entry) => entry.id === event.target.value);
                    if (selected) {
                      setDesign((previous) => ({
                        ...previous,
                        font: selected.id,
                        weight: selected.weights.includes(previous.weight) ? previous.weight : selected.weights[0],
                      }));
                    }
                  }}
                >
                  <option value="" disabled>Choose a font</option>
                  {scriptFonts.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}{entry.id.startsWith('local-') ? ' · local' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="studio-field">
                <span>Weight</span>
                <select
                  value={weights.includes(design.weight) ? design.weight : weights[0]}
                  onChange={(event) => update('weight', Number(event.target.value))}
                >
                  {weights.map((weight) => <option key={weight} value={weight}>{weight}</option>)}
                </select>
              </label>
              <label className="studio-field">
                <span>Size <b>{design.size}px</b></span>
                <input type="range" min="12" max="180" step="1" value={design.size} onChange={(event) => update('size', Number(event.target.value))} />
              </label>
              <label className="studio-field">
                <span>Tracking <b>{design.tracking}px</b></span>
                <input type="range" min="-4" max="24" step="0.5" value={design.tracking} onChange={(event) => update('tracking', Number(event.target.value))} />
              </label>
              <label className="studio-field">
                <span>Leading <b>{design.leading.toFixed(2)}</b></span>
                <input type="range" min="0.8" max="2" step="0.05" value={design.leading} onChange={(event) => update('leading', Number(event.target.value))} />
              </label>
              <label className="studio-field">
                <span>Alignment</span>
                <select value={design.align} onChange={(event) => update('align', event.target.value)}>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <label className="studio-field">
                <span>Case</span>
                <select value={design.casing} onChange={(event) => update('casing', event.target.value)}>
                  <option value="none">As typed</option>
                  <option value="uppercase">Uppercase</option>
                  <option value="lowercase">Lowercase</option>
                </select>
              </label>
              <label className="studio-toggle">
                <input type="checkbox" checked={design.guides} onChange={(event) => update('guides', event.target.checked)} />
                <span>Show baseline &amp; x-height guides</span>
              </label>
              <div className="studio-upload">
                <div>
                  <b>Use a local font</b>
                  <small>TTF, OTF, or WOFF2 · stays on this device</small>
                </div>
                <button type="button" className="studio-quiet-button" onClick={() => gated('studio.uploadFont', () => fileRef.current?.click())}>
                  Choose file
                </button>
                <input ref={fileRef} type="file" accept=".ttf,.otf,.woff2,font/ttf,font/otf,font/woff2" hidden onChange={(event) => chooseFont(event.target.files?.[0])} />
              </div>
            </div>
            {tab === 'glyphs' && (
              <div className="studio-glyph-panel" role="tabpanel">
                <div className="studio-glyph-heading">
                  <div>
                    <p className="kicker">Character / Unicode</p>
                    <h2>{glyphName(activeGlyph)}</h2>
                  </div>
                  <code>U+{activeGlyph.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}</code>
                </div>
                <div className="studio-glyph-grid" style={{ fontFamily: family, fontWeight: design.weight }}>
                  {activeGlyphs.map((glyph) => (
                    <button
                      type="button"
                      key={glyph}
                      aria-label={`Insert ${glyphName(glyph)}, U+${glyph.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`}
                      onMouseEnter={() => setActiveGlyph(glyph)}
                      onFocus={() => setActiveGlyph(glyph)}
                      onClick={() => insertGlyph(glyph)}
                    >
                      {glyph === ' ' ? '␠' : glyph}
                    </button>
                  ))}
                </div>
                <p className="studio-glyph-hint">Select text in the editor, then choose a character to replace it.</p>
              </div>
            )}
            <div className="studio-export">
              <span className="studio-export-label">Export specimen / 2×</span>
              <button type="button" onClick={() => exportAs('svg')}>SVG <span aria-hidden="true">↗</span></button>
              <button type="button" onClick={() => exportAs('png')}>PNG <span aria-hidden="true">↗</span></button>
            </div>
            <div className="studio-feedback" aria-live="polite">
              {busy || notice || (overflow ? 'Preview clipped at the sheet edge. Exports need to fit.' : '')}
            </div>
          </div>
        </div>

        <aside className="studio-side-note">
          <p className="kicker">{side === 'ar' ? 'ورقة العيّنة' : 'Specimen sheet'}</p>
          <p>
            {side === 'ar'
              ? 'اسحب الحروف مباشرة على الورقة أو أدر القرص لتبديل الاتجاه.'
              : 'Drag directly on the sheet to move or tilt. Turn the dial to morph direction.'}
          </p>
          <div className="studio-side-mark" aria-hidden="true">{side === 'ar' ? 'أب' : 'Aa'}<span>↗</span></div>
          <p className="studio-font-credit">Open fonts from Google Fonts; font licenses linked in the app credits.</p>
        </aside>
      </div>
    </section>
  );
}
