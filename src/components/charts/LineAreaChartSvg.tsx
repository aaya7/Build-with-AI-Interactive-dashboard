import React, { useMemo, useState } from 'react';
import { getSeriesColor } from '../../utils/salesData';
import { useContainerWidth } from './useContainerWidth';

export interface LineSeries {
  name: string;
  color?: string;
  dashed?: boolean;
  points: { key: string; label: string; value: number }[];
}

interface LineAreaChartSvgProps {
  series: LineSeries[];
  height?: number;
  fillArea?: boolean;
  formatValue?: (val: number) => string;
  formatAxis?: (val: number) => string;
  onSelectPoint?: (key: string) => void;
}

export const LineAreaChartSvg: React.FC<LineAreaChartSvgProps> = ({
  series,
  height = 290,
  fillArea = true,
  formatValue = (v) => v.toLocaleString('en-US'),
  formatAxis = (v) => v.toLocaleString('en-US'),
  onSelectPoint,
}) => {
  const { ref, width } = useContainerWidth(640);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const primaryPoints = series[0]?.points ?? [];

  const maxVal = useMemo(() => {
    let m = 0;
    for (const s of series) {
      for (const p of s.points) {
        if (p.value > m) m = p.value;
      }
    }
    return m === 0 ? 10 : m * 1.12;
  }, [series]);

  if (primaryPoints.length === 0) {
    return (
      <div
        ref={ref}
        style={{ height }}
        className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
      >
        No time-series data matches the current filters.
      </div>
    );
  }

  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(100, height - padTop - padBottom);
  const count = primaryPoints.length;

  const getX = (idx: number) => {
    if (count === 1) return padLeft + plotW / 2;
    return padLeft + (idx / (count - 1)) * plotW;
  };
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const labelStep = Math.max(1, Math.ceil(count / Math.max(4, Math.floor(plotW / 76))));

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={width} height={height} className="overflow-visible block">
        <defs>
          {series.map((s, sIdx) => {
            const color = s.color ?? getSeriesColor(s.name, sIdx);
            return (
              <linearGradient key={s.name} id={`area-grad-${sIdx}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={color} stopOpacity={0.01} />
              </linearGradient>
            );
          })}
        </defs>

        {/* Horizontal grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + plotH - t * plotH;
          const val = t * maxVal;
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
              >
                {formatAxis(val)}
              </text>
            </g>
          );
        })}

        {/* X axis labels */}
        {primaryPoints.map((pt, idx) => {
          if (idx % labelStep !== 0 && idx !== count - 1) return null;
          const x = getX(idx);
          return (
            <text
              key={pt.key}
              x={x}
              y={padTop + plotH + 18}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px]"
            >
              {pt.label}
            </text>
          );
        })}

        {/* Series paths */}
        {series.map((s, sIdx) => {
          const color = s.color ?? getSeriesColor(s.name, sIdx);
          if (s.points.length === 0) return null;

          const linePath = s.points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p.value).toFixed(1)}`)
            .join(' ');

          const areaPath =
            fillArea && !s.dashed && s.points.length > 1
              ? `${linePath} L ${getX(s.points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
              : null;

          return (
            <g key={s.name}>
              {areaPath && <path d={areaPath} fill={`url(#area-grad-${sIdx})`} />}
              <path
                d={linePath}
                fill="none"
                stroke={color}
                strokeWidth={s.dashed ? 1.8 : 2.2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.points.length <= 25 &&
                !s.dashed &&
                s.points.map((p, idx) => (
                  <circle
                    key={p.key}
                    cx={getX(idx)}
                    cy={getY(p.value)}
                    r={hoverIdx === idx ? 4.5 : 2.8}
                    fill={color}
                    className="stroke-white dark:stroke-slate-900"
                    strokeWidth={1.5}
                  />
                ))}
            </g>
          );
        })}

        {/* Crosshair and hover hit targets */}
        {hoverIdx !== null && primaryPoints[hoverIdx] && (
          <g>
            <line
              x1={getX(hoverIdx)}
              y1={padTop}
              x2={getX(hoverIdx)}
              y2={padTop + plotH}
              className="stroke-slate-400 dark:stroke-slate-600"
              strokeDasharray="3 3"
            />
            {series.map((s, sIdx) => {
              const p = s.points[hoverIdx];
              if (!p) return null;
              const color = s.color ?? getSeriesColor(s.name, sIdx);
              return (
                <circle
                  key={s.name}
                  cx={getX(hoverIdx)}
                  cy={getY(p.value)}
                  r={4.5}
                  fill={color}
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth={2}
                />
              );
            })}
          </g>
        )}

        {primaryPoints.map((pt, idx) => {
          const sliceW = count === 1 ? plotW : plotW / (count - 1);
          const x = Math.max(padLeft, getX(idx) - sliceW / 2);
          return (
            <rect
              key={pt.key}
              x={x}
              y={padTop}
              width={sliceW}
              height={plotH}
              fill="transparent"
              className={onSelectPoint ? 'cursor-pointer' : undefined}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => onSelectPoint?.(pt.key)}
            />
          );
        })}
      </svg>

      {hoverIdx !== null && primaryPoints[hoverIdx] && (
        <div
          className="pointer-events-none absolute z-20 min-w-[148px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 170, Math.max(padLeft, getX(hoverIdx) - 70)),
            top: 4,
          }}
        >
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {primaryPoints[hoverIdx].label}
          </div>
          <div className="mt-1 space-y-0.5">
            {series.map((s, sIdx) => {
              const p = s.points[hoverIdx];
              if (!p) return null;
              const color = s.color ?? getSeriesColor(s.name, sIdx);
              return (
                <div key={s.name} className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="inline-block h-2 w-2 rounded-xs" style={{ backgroundColor: color }} />
                    {s.name}
                  </span>
                  <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatValue(p.value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
