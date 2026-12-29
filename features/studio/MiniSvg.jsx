import React, { memo } from 'react';
import { normalizeDesign } from '../../shared/storage.ts';
import { computeEngineLayout, getResolvedWeight, PAPER_COLOR, SHEET_HEIGHT, SHEET_WIDTH } from './engines.ts';

function degrees(angle) {
  return ((angle * 180) / Math.PI).toFixed(2);
}

function runTransform(run) {
  let transform = `translate(${run.x.toFixed(1)} ${run.y.toFixed(1)})`;
  if (run.angle) transform += ` rotate(${degrees(run.angle)})`;
  if (run.scaleX !== 1 || run.scaleY !== 1) {
    transform += ` scale(${run.scaleX.toFixed(3)} ${run.scaleY.toFixed(3)})`;
  }
  return transform;
}

function textAnchor(run) {
  if (run.textAlign === 'center') return 'middle';
  return run.textAlign === (run.rtl ? 'left' : 'right') ? 'end' : 'start';
}

export default memo(function MiniSvg({ design, width = 160, height = 100, family }) {
  const nd = normalizeDesign(design);
  const { blocks, runs } = computeEngineLayout(nd);
  const weight = getResolvedWeight(nd.font, nd.weight);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${SHEET_WIDTH} ${SHEET_HEIGHT}`}
      width={width} height={height} role="img" aria-label={nd.text}>
      <rect width={SHEET_WIDTH} height={SHEET_HEIGHT} fill={PAPER_COLOR} />
      {blocks.map((block, index) => (
        <rect key={index} x={block.x.toFixed(1)} y={block.y.toFixed(1)}
          width={block.width.toFixed(1)} height={block.height.toFixed(1)}
          fill={block.fill} rx={block.rx || undefined}
          transform={block.angle ? `rotate(${degrees(block.angle)} ${block.cx.toFixed(1)} ${block.cy.toFixed(1)})` : undefined}
        />
      ))}
      {runs.map((run, index) => run.text && (
        <text key={index} transform={runTransform(run)} fill={run.fill}
          fontFamily={`'${family ?? nd.font}', sans-serif`} fontSize={run.fontSize.toFixed(1)}
          fontWeight={weight} textAnchor={textAnchor(run)}
          letterSpacing={run.tracking && !run.rtl ? `${run.tracking.toFixed(2)}px` : undefined}
          direction={run.rtl ? 'rtl' : undefined} unicodeBidi={run.rtl ? 'plaintext' : undefined}
          xmlSpace="preserve">{run.text}</text>
      ))}
    </svg>
  );
});
