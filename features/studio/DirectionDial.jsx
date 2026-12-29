import React, { useRef } from 'react';
import { applyDirectionStop } from './presets.ts';

const STOPS = ['straight', 'angled', 'cascade', 'vertical', 'radial', 'mirror', 'free'];
const LABELS = {
  en: ['Straight', 'Angled', 'Cascade', 'Vertical', 'Radial', 'Mirror', 'Free'],
  ar: ['مستقيم', 'مائل', 'متدرّج', 'عمودي', 'دائري', 'معكوس', 'حر'],
};

function stopAt(angle) {
  const step = 360 / STOPS.length;
  return STOPS[Math.floor((((angle + step / 2) % 360) + 360) % 360 / step)];
}

function angleFromPointer(event, svg) {
  const bounds = svg.getBoundingClientRect();
  const x = event.clientX - bounds.left - bounds.width / 2;
  const y = event.clientY - bounds.top - bounds.height / 2;
  return (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
}

function point(angle, radius) {
  const radians = (angle * Math.PI) / 180;
  return { x: 100 + Math.sin(radians) * radius, y: 100 - Math.cos(radians) * radius };
}

export default function DirectionDial({ direction = 'straight', dialAngle = 0, side = 'en', onChange }) {
  const svgRef = useRef(null);
  const dragRef = useRef(false);
  const angle = ((Number(dialAngle) || 0) % 360 + 360) % 360;
  const step = 360 / STOPS.length;
  const marker = point(angle, 65);
  const active = STOPS.indexOf(direction);
  const announce = (nextAngle) => {
    const normalized = (nextAngle + 360) % 360;
    const nextDirection = stopAt(normalized);
    if (onChange) onChange(nextDirection, normalized);
  };
  const begin = (event) => {
    dragRef.current = true;
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* ignore synthetic capture */ }
    announce(angleFromPointer(event, svgRef.current));
  };
  const move = (event) => {
    if (dragRef.current) announce(angleFromPointer(event, svgRef.current));
  };
  const end = () => { dragRef.current = false; };
  const keyDown = (event) => {
    let next = angle;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += event.shiftKey ? 15 : 3;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= event.shiftKey ? 15 : 3;
    else if (event.key === 'PageUp') next += step;
    else if (event.key === 'PageDown') next -= step;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 359.999;
    else return;
    event.preventDefault();
    announce(next);
  };
  const activeLabel = LABELS[side === 'ar' ? 'ar' : 'en'][Math.max(0, active)];

  return (
    <svg
      ref={svgRef}
      className="direction-dial"
      viewBox="0 0 200 200"
      role="slider"
      tabIndex={0}
      aria-label="Direction dial"
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(angle)}
      aria-valuetext={`${activeLabel} · ${Math.round(angle)}°`}
      data-direction={direction}
      data-dial-angle={Number(angle.toFixed(2))}
      onKeyDown={keyDown}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={(event) => { if (event.buttons === 0) end(); }}
    >
      <circle className="direction-dial-track" cx="100" cy="100" r="78" />
      <circle className="direction-dial-face" cx="100" cy="100" r="66" />
      {STOPS.map((stop, index) => {
        const tickAngle = index * step;
        const from = point(tickAngle, 72);
        const to = point(tickAngle, 79);
        const label = point(tickAngle, 91);
        return (
          <g key={stop} className={index === active ? 'direction-dial-stop is-active' : 'direction-dial-stop'}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
            <text x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central">{LABELS[side === 'ar' ? 'ar' : 'en'][index]}</text>
          </g>
        );
      })}
      <path className="direction-dial-sweep" d={`M 100 100 L ${marker.x} ${marker.y}`} />
      <circle className="direction-dial-hub" cx="100" cy="100" r="5" />
      <circle className="direction-dial-knob" cx={marker.x} cy={marker.y} r="7" />
    </svg>
  );
}
