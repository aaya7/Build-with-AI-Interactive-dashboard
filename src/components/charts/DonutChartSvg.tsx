import React, { useState } from 'react';
import { getSeriesColor } from '../../utils/salesData';

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  secondary?: string;
}

interface DonutChartSvgProps {
  slices: DonutSlice[];
  size?: number;
  centerLabel: string;
  centerValue: string;
  formatValue?: (val: number) => string;
  activeKey?: string | null;
  onSelectSlice?: (key: string) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
) {
  // Clamp full circle to avoid zero-length arc artifact
  const clampedEnd = endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
  const startOuter = polarToCartesian(cx, cy, outerR, clampedEnd);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const startInner = polarToCartesian(cx, cy, innerR, clampedEnd);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArcFlag = clampedEnd - startAngle <= 180 ? '0' : '1';

  return [
    'M',
    startOuter.x,
    startOuter.y,
    'A',
    outerR,
    outerR,
    0,
    largeArcFlag,
    0,
    endOuter.x,
    endOuter.y,
    'L',
    endInner.x,
    endInner.y,
    'A',
    innerR,
    innerR,
    0,
    largeArcFlag,
    1,
    startInner.x,
    startInner.y,
    'Z',
  ].join(' ');
}

export const DonutChartSvg: React.FC<DonutChartSvgProps> = ({
  slices,
  size = 210,
  centerLabel,
  centerValue,
  formatValue = (v) => v.toLocaleString('en-US'),
  activeKey = null,
  onSelectSlice,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total === 0 || slices.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No data for distribution view.
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 10;
  const innerR = outerR * 0.62;

  let currentAngle = 0;
  const computedSlices = slices.map((s, idx) => {
    const share = s.value / total;
    const sweep = share * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      ...s,
      share,
      startAngle,
      endAngle,
      color: getSeriesColor(s.label, idx),
    };
  });

  const focused = computedSlices.find((s) => s.key === (hoveredKey ?? activeKey));

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="relative shrink-0 self-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="overflow-visible">
          {computedSlices.map((slice) => {
            const isActive = hoveredKey === slice.key || activeKey === slice.key;
            const isDimmed =
              (hoveredKey !== null && hoveredKey !== slice.key) ||
              (hoveredKey === null && activeKey !== null && activeKey !== slice.key);

            return (
              <path
                key={slice.key}
                d={describeArc(
                  cx,
                  cy,
                  isActive ? outerR + 4 : outerR,
                  innerR,
                  slice.startAngle,
                  slice.endAngle
                )}
                fill={slice.color}
                opacity={isDimmed ? 0.35 : 0.95}
                className={`stroke-white dark:stroke-slate-900 transition-opacity duration-150 ${
                  onSelectSlice ? 'cursor-pointer' : ''
                }`}
                strokeWidth={2}
                onMouseEnter={() => setHoveredKey(slice.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => onSelectSlice?.(slice.key)}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-full">
            {focused ? focused.label : centerLabel}
          </span>
          <span className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {focused ? formatValue(focused.value) : centerValue}
          </span>
          {focused && (
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {(focused.share * 100).toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-2 min-w-0">
        {computedSlices.map((slice) => {
          const isSelected = activeKey === slice.key;
          return (
            <button
              key={slice.key}
              type="button"
              onClick={() => onSelectSlice?.(slice.key)}
              onMouseEnter={() => setHoveredKey(slice.key)}
              onMouseLeave={() => setHoveredKey(null)}
              className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                isSelected
                  ? 'bg-slate-100 dark:bg-slate-800/80'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                  {slice.label}
                </span>
              </span>
              <span className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                <span className="text-slate-900 dark:text-slate-100 font-medium">
                  {formatValue(slice.value)}
                </span>
                <span className="w-11 text-right text-slate-500 dark:text-slate-400">
                  {(slice.share * 100).toFixed(1)}%
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
