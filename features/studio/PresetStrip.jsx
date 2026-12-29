import React, { useMemo } from 'react';
import { UI_COPY } from '../../shared/lang.ts';
import MiniSvg from './MiniSvg.jsx';
import { getPresetsForSide } from './presets.ts';

export default function PresetStrip({ side = 'en', activePresetId, onSelect }) {
  const presets = useMemo(() => getPresetsForSide(side), [side]);
  const copy = UI_COPY[side === 'ar' ? 'ar' : 'en'];

  return (
    <div
      className="preset-strip"
      role="region"
      aria-label={side === 'ar' ? 'نماذج التكوين' : 'Composition presets'}
      dir={side === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="preset-strip-track">
        {presets.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              className={`preset-card${isActive ? ' is-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => onSelect(preset)}
            >
              <span className="preset-card-preview" aria-hidden="true">
                <MiniSvg design={preset.design} />
              </span>
              <span className="preset-card-meta">
                <span className="preset-card-name">{preset.name}</span>
                <span className="preset-card-engine">{copy.engines[preset.design.engine ?? 'direction']}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
