import React, { useMemo, useState } from 'react';
import { CHART_PALETTE, formatCurrency } from '../../utils/salesData';
import { useContainerWidth } from './useContainerWidth';

export interface ScatterPoint {
  key: string;
  label: string;
  x: number; // Unit Price
  y: number; // Units Sold
  size: number; // Total Revenue
  group?: string;
}

interface ScatterBubbleChartSvgProps {
  points: ScatterPoint[];
  height?: number;
  xLabel?: string;
  yLabel?: string;
  onSelectPoint?: (key: string) => void;
  activeKey?: string | null;
}

export const ScatterBubbleChartSvg: React.FC<ScatterBubbleChartSvgProps> = ({
  points,
  height = 330,
  xLabel = 'Unit Price ($)',
  yLabel = 'Units Sold',
  onSelectPoint,
  activeKey = null,
}) => {
  const { ref, width } = useContainerWidth(640);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const bounds = useMemo(() => {
    if (points.length === 0) {
      return { minX: 0, maxX: 200, minY: 0, maxY: 20, maxSize: 1000, avgX: 100, avgY: 10 };
    }
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const sizes = points.map((p) => p.size);
    const minX = Math.max(0, Math.min(...xs) - 15);
    const maxX = Math.max(...xs) + 18;
    const minY = Math.max(0, Math.min(...ys) - 2);
    const maxY = Math.max(...ys) + 2;
    const maxSize = Math.max(...sizes, 1);
    const avgX = xs.reduce((a, b) => a + b, 0) / xs.length;
    const avgY = ys.reduce((a, b) => a + b, 0) / ys.length;
    return { minX, maxX, minY, maxY, maxSize, avgX, avgY };
  }, [points]);

  if (points.length === 0) {
    return (
      <div
        ref={ref}
        style={{ height }}
        className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
      >
        No product metrics match the active filters.
      </div>
    );
  }

  const padLeft = 52;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = Math.max(140, width - padLeft - padRight);
  const plotH = Math.max(120, height - padTop - padBottom);

  const getX = (val: number) =>
    padLeft + ((val - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX)) * plotW;
  const getY = (val: number) =>
    padTop + plotH - ((val - bounds.minY) / Math.max(1, bounds.maxY - bounds.minY)) * plotH;

  const avgPx = getX(bounds.avgX);
  const avgPy = getY(bounds.avgY);
  const hoveredPt = points.find((p) => p.key === hoveredKey);

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={width} height={height} className="overflow-visible block">
        {/* Y gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = bounds.minY + t * (bounds.maxY - bounds.minY);
          const y = getY(val);
          return (
            <g key={`y-${t}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
              >
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        {/* X gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = bounds.minX + t * (bounds.maxX - bounds.minX);
          const x = getX(val);
          return (
            <g key={`x-${t}`}>
              <line
                x1={x}
                y1={padTop}
                x2={x}
                y2={padTop + plotH}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={x}
                y={padTop + plotH + 16}
                textAnchor="middle"
                className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
              >
                ${Math.round(val)}
              </text>
            </g>
          );
        })}

        {/* Quadrant average reference lines */}
        <line
          x1={avgPx}
          y1={padTop}
          x2={avgPx}
          y2={padTop + plotH}
          className="stroke-slate-300 dark:stroke-slate-700"
          strokeDasharray="5 4"
        />
        <line
          x1={padLeft}
          y1={avgPy}
          x2={width - padRight}
          y2={avgPy}
          className="stroke-slate-300 dark:stroke-slate-700"
          strokeDasharray="5 4"
        />
        <text
          x={avgPx + 5}
          y={padTop + 12}
          className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
        >
          Avg ${bounds.avgX.toFixed(0)}
        </text>
        <text
          x={padLeft + 6}
          y={avgPy - 5}
          className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
        >
          Avg {bounds.avgY.toFixed(1)} units
        </text>

        {/* Axis titles */}
        <text
          x={padLeft + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          className="fill-slate-500 dark:fill-slate-400 text-[11px] font-medium"
        >
          {xLabel}
        </text>
        <text
          x={14}
          y={padTop + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90, 14, ${padTop + plotH / 2})`}
          className="fill-slate-500 dark:fill-slate-400 text-[11px] font-medium"
        >
          {yLabel}
        </text>

        {/* Bubbles */}
        {points.map((pt, idx) => {
          const cx = getX(pt.x);
          const cy = getY(pt.y);
          const r = 8 + Math.sqrt(pt.size / bounds.maxSize) * 18;
          const color = CHART_PALETTE[idx % CHART_PALETTE.length];
          const isHovered = hoveredKey === pt.key;
          const isDimmed = activeKey !== null && activeKey !== pt.key;

          return (
            <g
              key={pt.key}
              opacity={isDimmed ? 0.3 : 1}
              className={onSelectPoint ? 'cursor-pointer' : undefined}
              onMouseEnter={() => setHoveredKey(pt.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => onSelectPoint?.(pt.key)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? r + 2 : r}
                fill={color}
                fillOpacity={isHovered ? 0.85 : 0.65}
                stroke={color}
                strokeWidth={isHovered ? 2 : 1.5}
              />
              <text
                x={cx}
                y={cy - r - 4}
                textAnchor="middle"
                className="pointer-events-none fill-slate-700 dark:fill-slate-300 text-[10px] font-medium"
              >
                {pt.label.split(' ').slice(-2).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredPt && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 210, Math.max(16, getX(hoveredPt.x) - 80)),
            top: Math.max(4, getY(hoveredPt.y) - 72),
          }}
        >
          <div className="font-medium text-slate-900 dark:text-slate-100">{hoveredPt.label}</div>
          <div className="mt-1 space-y-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
            <div>Unit Price: {formatCurrency(hoveredPt.x)}</div>
            <div>Units Sold: {hoveredPt.y}</div>
            <div>Revenue: {formatCurrency(hoveredPt.size)}</div>
          </div>
        </div>
      )}
    </div>
  );
};
