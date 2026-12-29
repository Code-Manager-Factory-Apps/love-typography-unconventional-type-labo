import React, { useEffect, useId, useRef, useState } from 'react';
import { canStudy, chooseLevel } from '../../shared/levels.js';
import { requestUpgrade } from '../../shared/entitlements.ts';
import { useSide } from '../../shared/lang.ts';
import { LEVELS, finish, isComplete, useProgress } from '../../shared/storage.ts';
import { DIRECTION_DRILLS, scoreDirectionDrill } from './drills.ts';
import { getLessonsForSide, lessons } from './lessons.ts';
import './learn.css';

const DRILL_META = {
  'tilt-tension': {
    min: -45,
    max: 45,
    step: 1,
    controlType: 'dial',
    specimen: { en: 'TENSION', ar: 'توتر بصري' },
  },
  'measure-squeeze': {
    min: -12,
    max: 14,
    step: 0.5,
    controlType: 'caliper',
    specimen: { en: 'MEASURE', ar: 'شد السطر داخل القياس' },
  },
  'wave-rhythm': {
    min: 0,
    max: 90,
    step: 1,
    controlType: 'caliper',
    specimen: { en: 'WAVE RHYTHM', ar: 'إيقاع الموجة' },
  },
  'radial-seal': {
    min: 45,
    max: 320,
    step: 1,
    controlType: 'dial',
    specimen: { en: 'RADIAL SEAL · TYPE LAB', ar: 'ختم دائري · مختبر الخط' },
  },
  'mirror-balance': {
    min: -120,
    max: 120,
    step: 1,
    controlType: 'caliper',
    specimen: { en: 'MIRROR', ar: 'انعكاس' },
  },
};

const LEARN_COPY = {
  en: {
    kicker: 'LEARN / PRACTICE LAB',
    titleLine1: 'Fix the direction.',
    titleLine2: 'Train the eye.',
    intro: 'Drag the specimen directly or turn the tactile gauge to solve each typographic brief, then explore the nine field notes below.',
    drillsKicker: '01 / FIX THE DIRECTION',
    drillsHeading: 'Interactive Direction Drills',
    showTarget: 'Target overlay',
    checkSave: 'Score & Save',
    reset: 'Reset',
    bestSaved: 'Best saved',
    scoreLabel: 'SCORE',
    targetRange: 'Target',
    dragHint: 'Drag directly on the specimen or adjust the gauge',
    lessonsKicker: '02 / FIELD NOTES',
    lessonsHeading: 'Nine Classic Lessons',
    levelLabel: 'YOUR LEVEL',
    notFound: 'That lesson link was not found. Choose a lesson from this level.',
    readPracticeCheck: 'Read · practice · check',
    drillQuizPrefix: 'Drill',
    quizPrefix: 'Quiz',
    allAvailable: '← All available lessons',
    expertTitle: 'Expert lessons',
    upgradeBtn: 'View upgrade options',
    allLevelPrefix: '← All',
    allLevelSuffix: 'lessons',
    interactiveDrill: 'INTERACTIVE DRILL',
    checkDrill: 'Check drill',
    quickCheck: 'QUICK CHECK',
    points: 'POINTS',
    submitAnswer: 'Submit answer',
    lessonComplete: 'LESSON COMPLETE',
    goodEye: 'Good eye. Keep going.',
    savedDevice: 'Progress saved on this device.',
    saving: 'Saving progress…',
    retrySaving: 'Retry saving',
    backToLessons: 'Back to lessons',
    wrongDrill: 'Not quite. Compare the specimens, then choose again. You can retry this drill.',
    wrongQuiz: 'That answer needs another look. Review the explanation and try once more.',
    passedBadge: 'Target hit',
  },
  ar: {
    kicker: 'تعلّم / مختبر التطبيق',
    titleLine1: 'أصلح الاتجاه.',
    titleLine2: 'درّب العين.',
    intro: 'اسحب النموذج مباشرة على اللوحة أو اضبط المقياس اللمسي لحل كل تمرين طباعي، ثم تابع الدروس التسعة أدناه.',
    drillsKicker: '01 / أصلح الاتجاه',
    drillsHeading: 'تمارين الاتجاه التفاعلية',
    showTarget: 'إظهار الهدف',
    checkSave: 'تقييم وحفظ',
    reset: 'إعادة',
    bestSaved: 'أفضل نتيجة',
    scoreLabel: 'النتيجة',
    targetRange: 'النطاق المطلوب',
    dragHint: 'اسحب مباشرة على النموذج أو حرّك المقياس',
    lessonsKicker: '02 / مذكرات الحقل',
    lessonsHeading: 'الدروس التسعة الأساسية',
    levelLabel: 'المستوى',
    notFound: 'لم يتم العثور على رابط الدرس. اختر درساً من هذا المستوى.',
    readPracticeCheck: 'اقرأ · تدرّب · تحقّق',
    drillQuizPrefix: 'تمرين',
    quizPrefix: 'اختبار',
    allAvailable: '→ كل الدروس المتاحة',
    expertTitle: 'دروس المستوى المتقدم',
    upgradeBtn: 'عرض خيارات الترقية',
    allLevelPrefix: '→ كل دروس',
    allLevelSuffix: '',
    interactiveDrill: 'تمرين تفاعلي',
    checkDrill: 'تحقق من التمرين',
    quickCheck: 'اختبار سريع',
    points: 'نقطة',
    submitAnswer: 'إرسال الإجابة',
    lessonComplete: 'اكتمل الدرس',
    goodEye: 'عين دقيقة. واصل التقدّم.',
    savedDevice: 'تم حفظ التقدم على هذا الجهاز.',
    saving: 'جارٍ حفظ التقدم…',
    retrySaving: 'إعادة المحاولة',
    backToLessons: 'العودة إلى الدروس',
    wrongDrill: 'ليست دقيقة بعد. قارن بين النماذج ثم اختر مجدداً.',
    wrongQuiz: 'تحتاج هذه الإجابة إلى نظرة أخرى. راجع الشرح وحاول مرة أخرى.',
    passedBadge: 'ضمن الهدف',
  },
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundToStep(value, step) {
  const inv = 1 / step;
  return Math.round(value * inv) / inv;
}

function formatDrillValue(value, unit) {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}${unit}`;
}

function buildWavePath(xStart, xEnd, yBase, amplitude, samples = 48) {
  const pts = [];
  const span = xEnd - xStart;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const x = xStart + t * span;
    const y = yBase - Math.sin(t * Math.PI * 2) * amplitude;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function buildArcPath(cx, cy, radius, spanDeg) {
  const clamped = clamp(spanDeg, 10, 355);
  const startDeg = -90 - clamped / 2;
  const endDeg = -90 + clamped / 2;
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = (endDeg * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArc = clamped > 180 ? 1 : 0;
  return {
    d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    endX: x2,
    endY: y2,
  };
}

function DirectionSpecimenSvg({ drill, value, side, showTarget, onChange }) {
  const svgRef = useRef(null);
  const uid = useId().replace(/:/g, '');
  const meta = DRILL_META[drill.id];
  const specimenText = meta.specimen[side];
  const isArabic = side === 'ar';

  function updateFromPointer(clientX, clientY) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * 640;
    const y = ((clientY - rect.top) / rect.height) * 320;
    const dx = x - 320;
    const dy = y - 160;

    let next = value;
    if (drill.id === 'tilt-tension') {
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const normalized = deg > 90 ? deg - 180 : deg < -90 ? deg + 180 : deg;
      next = clamp(roundToStep(normalized, meta.step), meta.min, meta.max);
    } else if (drill.id === 'measure-squeeze') {
      const ratio = clamp((x - 160) / 320, 0, 1);
      next = clamp(roundToStep(meta.min + ratio * (meta.max - meta.min), meta.step), meta.min, meta.max);
    } else if (drill.id === 'wave-rhythm') {
      next = clamp(roundToStep(Math.abs(160 - y) * 1.15, meta.step), meta.min, meta.max);
    } else if (drill.id === 'radial-seal') {
      const angleFromTop = Math.atan2(dx, -dy) * (180 / Math.PI);
      const span = clamp(Math.abs(angleFromTop) * 2, meta.min, meta.max);
      next = roundToStep(span, meta.step);
    } else if (drill.id === 'mirror-balance') {
      next = clamp(roundToStep(dx, meta.step), meta.min, meta.max);
    }
    onChange(next);
  }

  function handlePointerDown(e) {
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore synthetic capture */ }
    updateFromPointer(e.clientX, e.clientY);
  }

  function handlePointerMove(e) {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    if (!e.currentTarget.hasPointerCapture?.(e.pointerId) && e.buttons === 0) return;
    updateFromPointer(e.clientX, e.clientY);
  }

  const fontFamily = isArabic
    ? '"Cairo", "Noto Naskh Arabic", "Amiri", "Helvetica Neue", Arial, sans-serif'
    : '"Helvetica Neue", Helvetica, Arial, sans-serif';

  const wavePathId = `wave-${uid}`;
  const targetWavePathId = `target-wave-${uid}`;
  const arcPathId = `arc-${uid}`;

  const activeArc = drill.id === 'radial-seal' ? buildArcPath(320, 160, 96, value) : null;
  const targetArc = drill.id === 'radial-seal' ? buildArcPath(320, 160, 96, drill.target.ideal) : null;

  return (
    <svg
      ref={svgRef}
      className="direction-specimen-svg"
      viewBox="0 0 640 320"
      role="img"
      aria-label={drill.title[side]}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
    >
      {/* Specimen sheet corner registration marks */}
      <g className="specimen-marks" stroke="#c9c8c0" strokeWidth="1" fill="none">
        <path d="M 20 34 L 20 20 L 34 20" />
        <path d="M 606 20 L 620 20 L 620 34" />
        <path d="M 20 286 L 20 300 L 34 300" />
        <path d="M 606 300 L 620 300 L 620 286" />
        <line x1="320" y1="24" x2="320" y2="36" />
        <line x1="320" y1="284" x2="320" y2="296" />
        <line x1="24" y1="160" x2="36" y2="160" />
        <line x1="604" y1="160" x2="616" y2="160" />
      </g>

      {/* Sheet edition caption */}
      <text x="40" y="34" className="specimen-caption">
        {isArabic ? `نموذج اتجاهي · ${drill.id}` : `SPECIMEN SHEET · ${drill.id.toUpperCase()}`}
      </text>
      <text x="600" y="34" textAnchor="end" className="specimen-caption">
        {formatDrillValue(value, drill.unit)}
      </text>

      {drill.id === 'tilt-tension' && (
        <g>
          <line x1="90" y1="160" x2="550" y2="160" stroke="#d8d7cf" strokeDasharray="4 4" />
          {showTarget && (
            <g transform={`rotate(${drill.target.ideal} 320 160)`}>
              <line x1="120" y1="160" x2="520" y2="160" stroke="#ff5325" strokeWidth="1.5" strokeDasharray="5 4" />
              <text
                x="320"
                y="150"
                textAnchor="middle"
                fill="#ff5325"
                opacity="0.34"
                fontFamily={fontFamily}
                fontSize="48"
                fontWeight="700"
              >
                {specimenText}
              </text>
            </g>
          )}
          <g transform={`rotate(${value} 320 160)`}>
            <line x1="110" y1="160" x2="520" y2="160" stroke="#151513" strokeWidth="1" opacity="0.35" />
            <text
              x="320"
              y="150"
              textAnchor="middle"
              fill="#151513"
              fontFamily={fontFamily}
              fontSize="48"
              fontWeight="700"
              letterSpacing={isArabic ? '0' : '-0.02em'}
            >
              {specimenText}
            </text>
            <circle cx="520" cy="160" r="9" fill="#ff5325" stroke="#f6f5ef" strokeWidth="2" className="specimen-handle" />
          </g>
          <circle cx="320" cy="160" r="4" fill="#151513" />
        </g>
      )}

      {drill.id === 'measure-squeeze' && (
        <g>
          {/* Fixed measure box */}
          <line x1="160" y1="70" x2="160" y2="250" stroke="#151513" strokeWidth="1.5" />
          <line x1="480" y1="70" x2="480" y2="250" stroke="#151513" strokeWidth="1.5" />
          <line x1="160" y1="220" x2="480" y2="220" stroke="#c9c8c0" strokeWidth="1" />
          {showTarget && (
            <text
              x="320"
              y="174"
              textAnchor="middle"
              fill="#ff5325"
              opacity="0.3"
              fontFamily={fontFamily}
              fontSize={isArabic ? '32' : '46'}
              fontWeight="700"
              letterSpacing={isArabic ? undefined : `${drill.target.ideal}px`}
              wordSpacing={isArabic ? `${drill.target.ideal * 2}px` : undefined}
            >
              {specimenText}
            </text>
          )}
          <text
            x="320"
            y="174"
            textAnchor="middle"
            fill="#151513"
            fontFamily={fontFamily}
            fontSize={isArabic ? '32' : '46'}
            fontWeight="700"
            letterSpacing={isArabic ? undefined : `${value}px`}
            wordSpacing={isArabic ? `${value * 2}px` : undefined}
          >
            {specimenText}
          </text>
          {/* Interactive caliper handle along measure bar */}
          <circle
            cx={160 + ((value - meta.min) / (meta.max - meta.min)) * 320}
            cy="220"
            r="9"
            fill="#ff5325"
            stroke="#f6f5ef"
            strokeWidth="2"
            className="specimen-handle"
          />
        </g>
      )}

      {drill.id === 'wave-rhythm' && (
        <g>
          <defs>
            <path id={wavePathId} d={buildWavePath(90, 550, 170, value)} />
            <path id={targetWavePathId} d={buildWavePath(90, 550, 170, drill.target.ideal)} />
          </defs>
          <line x1="90" y1="170" x2="550" y2="170" stroke="#d8d7cf" strokeDasharray="4 4" />
          {showTarget && (
            <path
              d={buildWavePath(90, 550, 170, drill.target.ideal)}
              fill="none"
              stroke="#ff5325"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          )}
          <path
            d={buildWavePath(90, 550, 170, value)}
            fill="none"
            stroke="#151513"
            strokeWidth="1"
            opacity="0.25"
          />
          <text
            fill="#151513"
            fontFamily={fontFamily}
            fontSize={isArabic ? '30' : '36'}
            fontWeight="700"
            textAnchor="middle"
          >
            <textPath href={`#${wavePathId}`} startOffset="50%">
              {specimenText}
            </textPath>
          </text>
          <circle
            cx="205"
            cy={170 - value}
            r="9"
            fill="#ff5325"
            stroke="#f6f5ef"
            strokeWidth="2"
            className="specimen-handle"
          />
        </g>
      )}

      {drill.id === 'radial-seal' && activeArc && targetArc && (
        <g>
          <defs>
            <path id={arcPathId} d={activeArc.d} />
          </defs>
          <circle cx="320" cy="160" r="96" fill="none" stroke="#d8d7cf" strokeDasharray="3 4" />
          {showTarget && (
            <path
              d={targetArc.d}
              fill="none"
              stroke="#ff5325"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}
          <path d={activeArc.d} fill="none" stroke="#151513" strokeWidth="1" opacity="0.3" />
          <text
            fill="#151513"
            fontFamily={fontFamily}
            fontSize={isArabic ? '20' : '22'}
            fontWeight="700"
            letterSpacing={isArabic ? undefined : '0.08em'}
            textAnchor="middle"
          >
            <textPath href={`#${arcPathId}`} startOffset="50%">
              {specimenText}
            </textPath>
          </text>
          <circle cx="320" cy="160" r="3.5" fill="#151513" />
          <circle
            cx={activeArc.endX}
            cy={activeArc.endY}
            r="9"
            fill="#ff5325"
            stroke="#f6f5ef"
            strokeWidth="2"
            className="specimen-handle"
          />
        </g>
      )}

      {drill.id === 'mirror-balance' && (
        <g>
          {/* Mirror axis */}
          <line x1="320" y1="54" x2="320" y2="266" stroke="#151513" strokeWidth="1.5" strokeDasharray="4 4" />
          {showTarget && (
            <g transform="translate(320, 174) scale(-1, 1)">
              <text
                x="14"
                y="0"
                textAnchor="start"
                fill="#ff5325"
                opacity="0.3"
                fontFamily={fontFamily}
                fontSize="40"
                fontWeight="700"
              >
                {specimenText}
              </text>
            </g>
          )}
          {/* Left anchor word */}
          <text
            x="306"
            y="174"
            textAnchor="end"
            fill="#151513"
            fontFamily={fontFamily}
            fontSize="40"
            fontWeight="700"
          >
            {specimenText}
          </text>
          {/* Right mirrored word */}
          <g transform={`translate(${320 + value}, 174) scale(-1, 1)`}>
            <text
              x="14"
              y="0"
              textAnchor="start"
              fill="#151513"
              opacity="0.82"
              fontFamily={fontFamily}
              fontSize="40"
              fontWeight="700"
            >
              {specimenText}
            </text>
          </g>
          <circle
            cx={320 + value}
            cy="228"
            r="9"
            fill="#ff5325"
            stroke="#f6f5ef"
            strokeWidth="2"
            className="specimen-handle"
          />
        </g>
      )}
    </svg>
  );
}

function TactileGauge({ drill, value, side, showTarget, onChange }) {
  const meta = DRILL_META[drill.id];
  const gaugeRef = useRef(null);

  function handleKeyDown(e) {
    let next = value;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = value + meta.step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = value - meta.step;
    else if (e.key === 'Home') next = meta.min;
    else if (e.key === 'End') next = meta.max;
    else return;
    e.preventDefault();
    onChange(clamp(roundToStep(next, meta.step), meta.min, meta.max));
  }

  function updateLinear(clientX) {
    const el = gaugeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    onChange(clamp(roundToStep(meta.min + ratio * (meta.max - meta.min), meta.step), meta.min, meta.max));
  }

  function updateDial(clientX, clientY) {
    const el = gaugeRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientX - cx, -(clientY - cy)) * 180) / Math.PI;
    if (drill.id === 'tilt-tension') {
      onChange(clamp(roundToStep(deg, meta.step), meta.min, meta.max));
    } else {
      const normalized = deg < 0 ? deg + 360 : deg;
      onChange(clamp(roundToStep(normalized, meta.step), meta.min, meta.max));
    }
  }

  if (meta.controlType === 'dial') {
    const ratio = (value - meta.min) / (meta.max - meta.min);
    const dialAngle = -135 + ratio * 270;
    const targetStartRatio = (drill.target.min - meta.min) / (meta.max - meta.min);
    const targetEndRatio = (drill.target.max - meta.min) / (meta.max - meta.min);
    const targetStartDeg = -135 + targetStartRatio * 270 - 90;
    const targetEndDeg = -135 + targetEndRatio * 270 - 90;
    const r = 46;
    const x1 = 60 + r * Math.cos((targetStartDeg * Math.PI) / 180);
    const y1 = 60 + r * Math.sin((targetStartDeg * Math.PI) / 180);
    const x2 = 60 + r * Math.cos((targetEndDeg * Math.PI) / 180);
    const y2 = 60 + r * Math.sin((targetEndDeg * Math.PI) / 180);

    return (
      <div className="gauge-wrap">
        <svg
          ref={gaugeRef}
          className="tactile-dial"
          viewBox="0 0 120 120"
          role="slider"
          tabIndex={0}
          aria-label={drill.title[side]}
          aria-valuemin={meta.min}
          aria-valuemax={meta.max}
          aria-valuenow={value}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => {
            try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore synthetic capture */ }
            updateDial(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            updateDial(e.clientX, e.clientY);
          }}
        >
          <circle cx="60" cy="60" r="52" fill="#f6f5ef" stroke="#151513" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="46" fill="none" stroke="#d8d7cf" strokeWidth="3" />
          {showTarget && (
            <path
              d={`M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`}
              fill="none"
              stroke="#ff5325"
              strokeWidth="4"
            />
          )}
          <g transform={`rotate(${dialAngle} 60 60)`}>
            <line x1="60" y1="60" x2="60" y2="18" stroke="#151513" strokeWidth="2.5" />
            <circle cx="60" cy="20" r="4.5" fill="#ff5325" />
          </g>
          <circle cx="60" cy="60" r="4" fill="#151513" />
        </svg>
        <div className="gauge-stepper">
          <button
            type="button"
            className="nudge-btn"
            aria-label={`Decrease ${drill.title[side]}`}
            onClick={() => onChange(clamp(roundToStep(value - meta.step, meta.step), meta.min, meta.max))}
          >
            −
          </button>
          <output className="gauge-readout">{formatDrillValue(value, drill.unit)}</output>
          <button
            type="button"
            className="nudge-btn"
            aria-label={`Increase ${drill.title[side]}`}
            onClick={() => onChange(clamp(roundToStep(value + meta.step, meta.step), meta.min, meta.max))}
          >
            +
          </button>
        </div>
      </div>
    );
  }

  const ratio = clamp((value - meta.min) / (meta.max - meta.min), 0, 1);
  const tMinRatio = clamp((drill.target.min - meta.min) / (meta.max - meta.min), 0, 1);
  const tMaxRatio = clamp((drill.target.max - meta.min) / (meta.max - meta.min), 0, 1);

  return (
    <div className="gauge-wrap gauge-caliper-wrap">
      <div
        ref={gaugeRef}
        className="tactile-caliper"
        role="slider"
        tabIndex={0}
        aria-label={drill.title[side]}
        aria-valuemin={meta.min}
        aria-valuemax={meta.max}
        aria-valuenow={value}
        onKeyDown={handleKeyDown}
        onPointerDown={(e) => {
          try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* ignore synthetic capture */ }
          updateLinear(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 0 && e.pointerType === 'mouse') return;
          updateLinear(e.clientX);
        }}
      >
        <div className="caliper-track" />
        {showTarget && (
          <div
            className="caliper-target-zone"
            style={{ left: `${tMinRatio * 100}%`, width: `${(tMaxRatio - tMinRatio) * 100}%` }}
          />
        )}
        <div className="caliper-thumb" style={{ left: `${ratio * 100}%` }} />
      </div>
      <div className="gauge-stepper">
        <button
          type="button"
          className="nudge-btn"
          aria-label={`Decrease ${drill.title[side]}`}
          onClick={() => onChange(clamp(roundToStep(value - meta.step, meta.step), meta.min, meta.max))}
        >
          −
        </button>
        <output className="gauge-readout">{formatDrillValue(value, drill.unit)}</output>
        <button
          type="button"
          className="nudge-btn"
          aria-label={`Increase ${drill.title[side]}`}
          onClick={() => onChange(clamp(roundToStep(value + meta.step, meta.step), meta.min, meta.max))}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Specimen({ variant }) {
  if (!variant.supportStyle) return <span className="drill-sample" style={variant.style}>{variant.sample}</span>;
  const [title, support] = variant.sample.split('\n');
  return (
    <span className="drill-sample drill-pair">
      <span style={variant.style}>{title}</span>
      <span style={variant.supportStyle}>{support}</span>
    </span>
  );
}

export default function Learn({ id }) {
  const progress = useProgress();
  const side = useSide();
  const copy = LEARN_COPY[side];
  const isRtl = side === 'ar';

  // Interactive Fix-the-Direction drill state
  const [activeDrillId, setActiveDrillId] = useState(DIRECTION_DRILLS[0].id);
  const [drillValues, setDrillValues] = useState(() =>
    Object.fromEntries(DIRECTION_DRILLS.map((d) => [d.id, d.initialValue])),
  );
  const [lastEvaluation, setLastEvaluation] = useState(null);
  const [showTarget, setShowTarget] = useState(false);
  const [drillSaveError, setDrillSaveError] = useState('');

  // Classic lesson state
  const [selected, setSelected] = useState(null);
  const [stage, setStage] = useState('drill');
  const [wrongCount, setWrongCount] = useState(0);
  const [drillScore, setDrillScore] = useState(null);
  const [quizScore, setQuizScore] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [persistenceError, setPersistenceError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSelected(null);
    setStage('drill');
    setWrongCount(0);
    setDrillScore(null);
    setQuizScore(null);
    setFeedback('');
    setPersistenceError('');
    setSaved(false);
  }, [id]);

  const activeDrill = DIRECTION_DRILLS.find((d) => d.id === activeDrillId) || DIRECTION_DRILLS[0];
  const activeDrillValue = drillValues[activeDrill.id] ?? activeDrill.initialValue;
  const savedDrillResult = progress.results[activeDrill.id];

  function handleDrillChange(nextVal) {
    setDrillValues((prev) => ({ ...prev, [activeDrill.id]: nextVal }));
    setDrillSaveError('');
  }

  function handleSelectDrill(nextId) {
    setActiveDrillId(nextId);
    setLastEvaluation(null);
    setDrillSaveError('');
  }

  function handleCheckDirectionDrill() {
    const evaluation = scoreDirectionDrill(activeDrill, activeDrillValue);
    setLastEvaluation({ id: activeDrill.id, ...evaluation });
    setShowTarget(true);
    try {
      finish(activeDrill.id, evaluation.score, evaluation.score);
      setDrillSaveError('');
    } catch (error) {
      setDrillSaveError(error instanceof Error ? error.message : 'Progress could not be saved.');
    }
  }

  function handleResetDirectionDrill() {
    setDrillValues((prev) => ({ ...prev, [activeDrill.id]: activeDrill.initialValue }));
    setLastEvaluation(null);
    setDrillSaveError('');
  }

  const localizedLessons = getLessonsForSide(side);
  const lesson = id ? localizedLessons.find((item) => item.id === id) : null;
  const listLevel = LEVELS.find((level) => id === level.toLowerCase());
  const requestedLevel = listLevel || progress.level;
  const activeLevel = canStudy(requestedLevel) ? requestedLevel : LEVELS[0];
  const levelLessons = localizedLessons.filter((item) => item.level === activeLevel);

  function switchLevel(level) {
    if (chooseLevel(level, setPersistenceError) && id) window.location.hash = '#learn';
  }

  function persistResults(drill, quiz) {
    try {
      finish(lesson.id, drill, quiz);
      setSaved(true);
      setPersistenceError('');
    } catch (error) {
      setSaved(false);
      setPersistenceError(error instanceof Error ? error.message : 'Progress could not be saved.');
    }
  }

  function checkDrill() {
    if (selected === null) return;
    if (selected !== lesson.drill.answer) {
      setWrongCount((value) => value + 1);
      setFeedback(copy.wrongDrill);
      return;
    }
    const score = wrongCount === 0 ? 100 : 50;
    setDrillScore(score);
    setSelected(null);
    setWrongCount(0);
    setStage('quiz');
    setFeedback('');
  }

  function submitQuiz() {
    if (selected === null) return;
    if (selected !== lesson.quiz.answer) {
      setWrongCount((value) => value + 1);
      setFeedback(copy.wrongQuiz);
      return;
    }
    const score = wrongCount === 0 ? 100 : 50;
    setQuizScore(score);
    const finalDrill = drillScore ?? 0;
    setSelected(null);
    setStage('complete');
    setFeedback(lesson.quiz.why);
    persistResults(finalDrill, score);
  }

  function retrySave() {
    if (drillScore !== null && quizScore !== null) persistResults(drillScore, quizScore);
  }

  if (!lesson) {
    const evalMatchesActive = lastEvaluation && lastEvaluation.id === activeDrill.id;
    return (
      <section id="learn" className="learn-view" dir={isRtl ? 'rtl' : 'ltr'}>
        <header className="learn-masthead">
          <p className="kicker">{copy.kicker}</p>
          <h1>{copy.titleLine1}<br />{copy.titleLine2}</h1>
          <p className="learn-intro">{copy.intro}</p>
        </header>

        <section className="direction-lab" aria-label={copy.drillsHeading}>
          <div className="direction-lab-head">
            <div>
              <p className="kicker">{copy.drillsKicker}</p>
              <h2>{copy.drillsHeading}</h2>
            </div>
            <button
              type="button"
              className="chip"
              aria-pressed={showTarget}
              onClick={() => setShowTarget((v) => !v)}
            >
              {copy.showTarget}
            </button>
          </div>

          <div className="direction-drill-tabs" role="tablist" aria-label={copy.drillsHeading}>
            {DIRECTION_DRILLS.map((d, idx) => {
              const savedRes = progress.results[d.id];
              const done = isComplete(savedRes);
              const isSelected = d.id === activeDrill.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`direction-tab${isSelected ? ' is-active' : ''}${done ? ' is-done' : ''}`}
                  onClick={() => handleSelectDrill(d.id)}
                >
                  <span className="direction-tab-num">{done ? '✓' : String(idx + 1).padStart(2, '0')}</span>
                  <span className="direction-tab-title">{d.title[side]}</span>
                  {savedRes && <span className="direction-tab-score">{savedRes.drill}</span>}
                </button>
              );
            })}
          </div>

          <div className="direction-stage">
            <div className="direction-specimen-frame">
              <DirectionSpecimenSvg
                drill={activeDrill}
                value={activeDrillValue}
                side={side}
                showTarget={showTarget}
                onChange={handleDrillChange}
              />
              <p className="direction-drag-hint">{copy.dragHint}</p>
            </div>

            <div className="direction-brief">
              <p className="direction-prompt">{activeDrill.prompt[side]}</p>
              <p className="direction-desc">{activeDrill.description[side]}</p>

              <TactileGauge
                drill={activeDrill}
                value={activeDrillValue}
                side={side}
                showTarget={showTarget}
                onChange={handleDrillChange}
              />

              <div className="direction-actions">
                <button type="button" className="btn" onClick={handleCheckDirectionDrill}>
                  {copy.checkSave}
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleResetDirectionDrill}>
                  {copy.reset}
                </button>
              </div>

              {evalMatchesActive && (
                <div className={`direction-score-card${lastEvaluation.passed ? ' is-passed' : ''}`} role="status">
                  <div className="direction-score-head">
                    <span>{copy.scoreLabel}</span>
                    <strong>{lastEvaluation.score}<small> / 100</small></strong>
                    {lastEvaluation.passed && <span className="direction-passed-tag">{copy.passedBadge}</span>}
                  </div>
                  <p className="direction-score-feedback">{lastEvaluation.feedback[side]}</p>
                  <p className="direction-target-note">
                    {copy.targetRange}: {activeDrill.target.min}{activeDrill.unit} – {activeDrill.target.max}{activeDrill.unit}
                  </p>
                </div>
              )}

              {drillSaveError && <p className="learn-error" role="alert">{drillSaveError}</p>}
              {savedDrillResult && (
                <p className="save-note">{copy.bestSaved}: {savedDrillResult.drill} / 100</p>
              )}
            </div>
          </div>
        </section>

        <div className="learn-lessons-section">
          <div className="learn-lessons-head">
            <p className="kicker">{copy.lessonsKicker}</p>
            <h2>{copy.lessonsHeading}</h2>
          </div>
          <div className="learn-levelbar">
            <span className="kicker">{copy.levelLabel}</span>
            <div className="learn-levels" role="group" aria-label="Choose lesson level">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className="chip"
                  aria-pressed={activeLevel === level}
                  onClick={() => switchLevel(level)}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          {persistenceError && <p className="learn-error" role="alert">{persistenceError}</p>}
          {id && !listLevel && <p className="learn-error" role="status">{copy.notFound}</p>}
          <div className="learn-list" aria-label={`${activeLevel} lessons`}>
            {levelLessons.map((item, index) => {
              const result = progress.results[item.id];
              const complete = isComplete(result);
              return (
                <a className="learn-row" href={`#learn/${item.id}`} key={item.id}>
                  <span
                    className={`learn-number${complete ? ' is-done' : ''}`}
                    aria-label={complete ? `Lesson ${index + 1}, complete` : `Lesson ${index + 1}`}
                  >
                    {complete ? '✓' : String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="learn-row-title">
                    {item.title}
                    <small>
                      {complete
                        ? `${copy.drillQuizPrefix} ${result.drill} · ${copy.quizPrefix} ${result.quiz}`
                        : copy.readPracticeCheck}
                    </small>
                  </span>
                  <span className="learn-arrow" aria-hidden="true">↗</span>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (!canStudy(lesson.level)) {
    return (
      <section id="learn" className="learn-view" dir={isRtl ? 'rtl' : 'ltr'}>
        <a href="#learn">{copy.allAvailable}</a>
        <h1>{copy.expertTitle}</h1>
        <button type="button" className="btn" onClick={requestUpgrade}>{copy.upgradeBtn}</button>
      </section>
    );
  }

  const listHref = `#learn/${lesson.level.toLowerCase()}`;
  const result = progress.results[lesson.id];
  return (
    <section id="learn" className="learn-view" dir={isRtl ? 'rtl' : 'ltr'}>
      <header className="lesson-head">
        <a href={listHref} className="lesson-back">{copy.allLevelPrefix} {lesson.level} {copy.allLevelSuffix}</a>
        <p className="kicker">
          {lesson.level.toUpperCase()} / {String(lessons.filter((item) => item.level === lesson.level).findIndex((item) => item.id === lesson.id) + 1).padStart(2, '0')}
        </p>
        <h1>{lesson.title}</h1>
        <p className="lesson-body">{lesson.body}</p>
      </header>

      <div className="lesson-work">
        <div className="lesson-progressline">
          <span className={stage === 'drill' ? 'active' : ''}>01 / Drill</span>
          <i />
          <span className={stage !== 'drill' ? 'active' : ''}>02 / Quiz</span>
          <i />
          <span className={stage === 'complete' ? 'active' : ''}>03 / Filed</span>
        </div>

        {stage === 'drill' && (
          <article className="lesson-card" aria-labelledby="drill-title">
            <p className="kicker">{copy.interactiveDrill}</p>
            <h2 id="drill-title">{lesson.drill.prompt}</h2>
            <div className="drill-options" data-lesson={lesson.id} role="radiogroup" aria-label="Choose a specimen">
              {lesson.drill.variants.map((variant, index) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected === index}
                  className={`drill-option${selected === index ? ' selected' : ''}`}
                  key={`${lesson.id}-variant-${index}`}
                  onClick={() => { setSelected(index); setFeedback(''); }}
                >
                  <Specimen variant={variant} />
                  <span className="drill-label">
                    <span>{variant.label}</span>
                    <span className="radio-mark" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
            {feedback && <p className="lesson-feedback" role="status">{feedback}</p>}
            <button type="button" className="btn" disabled={selected === null} onClick={checkDrill}>
              {copy.checkDrill}
            </button>
          </article>
        )}

        {stage === 'quiz' && (
          <article className="lesson-card" aria-labelledby="quiz-title">
            <p className="kicker">{copy.quickCheck} / {drillScore} {copy.points}</p>
            <h2 id="quiz-title">{lesson.quiz.prompt}</h2>
            <div className="quiz-options" role="radiogroup" aria-label="Choose an answer">
              {lesson.quiz.options.map((option, index) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected === index}
                  className={`quiz-option${selected === index ? ' selected' : ''}`}
                  key={`${lesson.id}-answer-${index}`}
                  onClick={() => { setSelected(index); setFeedback(''); }}
                >
                  <span className="quiz-index">{String.fromCharCode(65 + index)}</span>
                  <span>{option}</span>
                  <span className="radio-mark" aria-hidden="true" />
                </button>
              ))}
            </div>
            {feedback && <p className="lesson-feedback" role="status">{feedback}</p>}
            <button type="button" className="btn" disabled={selected === null} onClick={submitQuiz}>
              {copy.submitAnswer}
            </button>
          </article>
        )}

        {stage === 'complete' && (
          <article className="lesson-card lesson-result" aria-live="polite">
            <p className="kicker">{copy.lessonComplete}</p>
            <h2>{copy.goodEye}</h2>
            <p className="lesson-feedback">{lesson.drill.why}</p>
            <p className="lesson-feedback">{feedback}</p>
            <div className="score-pair">
              <div><span>DRILL</span><strong>{drillScore}<small> / 100</small></strong></div>
              <div><span>QUIZ</span><strong>{quizScore}<small> / 100</small></strong></div>
            </div>
            {persistenceError ? (
              <p className="learn-error" role="alert">
                {persistenceError}{' '}
                <button type="button" className="text-button" onClick={retrySave}>{copy.retrySaving}</button>
              </p>
            ) : (
              <p className="save-note">{saved ? copy.savedDevice : copy.saving}</p>
            )}
            {result && <p className="save-note">Best saved scores · Drill {result.drill} / Quiz {result.quiz}</p>}
            <a className="btn" href={listHref}>{copy.backToLessons}</a>
          </article>
        )}
      </div>
    </section>
  );
}
