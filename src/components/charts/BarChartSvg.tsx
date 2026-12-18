import React, { useMemo, useState } from 'react';
import { CHART_PALETTE, getSeriesColor } from '../../utils/salesData';
import { useContainerWidth } from './useContainerWidth';

export interface BarDatum {
  key: string;
  label: string;
  value: number;
  secondaryLabel?: string;
  segments?: { series: string; value: number }[];
}

interface BarChartSvgProps {
  data: BarDatum[];
  seriesNames?: string[];
  mode?: 'simple' | 'grouped' | 'stacked';
  orientation?: 'vertical' | 'horizontal';
  height?: number;
  formatValue?: (val: number) => string;
  formatAxis?: (val: number) => string;
  activeKey?: string | null;
  onSelectBar?: (key: string) => void;
  colorByBar?: boolean;
}

export const BarChartSvg: React.FC<BarChartSvgProps> = ({
  data,
  seriesNames = [],
  mode = 'simple',
  orientation = 'vertical',
  height = 300,
  formatValue = (v) => v.toLocaleString('en-US'),
  formatAxis = (v) => v.toLocaleString('en-US'),
  activeKey = null,
  onSelectBar,
  colorByBar = false,
}) => {
  const { ref, width } = useContainerWidth(640);
  const [hovered, setHovered] = useState<{
    idx: number;
    x: number;
    y: number;
    series?: string;
    value: number;
  } | null>(null);

  const maxVal = useMemo(() => {
    if (data.length === 0) return 10;
    let m = 0;
    for (const d of data) {
      if (mode === 'grouped' && d.segments) {
        for (const s of d.segments) {
          if (s.value > m) m = s.value;
        }
      } else if (mode === 'stacked' && d.segments) {
        const total = d.segments.reduce((sum, s) => sum + s.value, 0);
        if (total > m) m = total;
      } else {
        if (d.value > m) m = d.value;
      }
    }
    return m === 0 ? 10 : m * 1.12;
  }, [data, mode]);

  if (data.length === 0) {
    return (
      <div
        ref={ref}
        style={{ height }}
        className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
      >
        No matching records for the current filter selection.
      </div>
    );
  }

  if (orientation === 'horizontal') {
    const labelWidth = Math.min(200, Math.max(120, Math.floor(width * 0.28)));
    const padRight = 68;
    const padTop = 10;
    const padBottom = 18;
    const rowH = Math.max(30, Math.min(42, Math.floor((height - padTop - padBottom) / data.length)));
    const computedHeight = Math.max(height, data.length * rowH + padTop + padBottom);
    const plotW = Math.max(120, width - labelWidth - padRight);

    return (
      <div ref={ref} className="relative w-full select-none">
        <svg width={width} height={computedHeight} className="overflow-visible block">
          {/* Vertical gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const x = labelWidth + t * plotW;
            const val = t * maxVal;
            return (
              <g key={t}>
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={computedHeight - padBottom}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={x}
                  y={computedHeight - 4}
                  textAnchor="middle"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
                >
                  {formatAxis(val)}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const y = padTop + idx * rowH;
            const barH = Math.max(14, rowH - 12);
            const barY = y + (rowH - barH) / 2;
            const isDimmed = activeKey !== null && activeKey !== d.key;
            const isHovered = hovered?.idx === idx;

            if (mode === 'stacked' && d.segments && seriesNames.length > 0) {
              let cursorX = labelWidth;
              return (
                <g
                  key={d.key}
                  className={`transition-opacity duration-150 ${onSelectBar ? 'cursor-pointer' : ''}`}
                  opacity={isDimmed ? 0.35 : 1}
                  onClick={() => onSelectBar?.(d.key)}
                >
                  <text
                    x={labelWidth - 10}
                    y={y + rowH / 2 + 4}
                    textAnchor="end"
                    className="fill-slate-700 dark:fill-slate-300 text-[12px] font-medium"
                  >
                    {d.label.length > 26 ? `${d.label.slice(0, 24)}…` : d.label}
                  </text>
                  {seriesNames.map((sName, sIdx) => {
                    const segVal = d.segments?.find((s) => s.series === sName)?.value ?? 0;
                    const segW = Math.max(0, (segVal / maxVal) * plotW);
                    const segX = cursorX;
                    cursorX += segW;
                    return (
                      <rect
                        key={sName}
                        x={segX}
                        y={barY}
                        width={segW}
                        height={barH}
                        fill={getSeriesColor(sName, sIdx)}
                        rx={2}
                        onMouseEnter={() =>
                          setHovered({ idx, x: segX + segW / 2, y: barY, series: sName, value: segVal })
                        }
                        onMouseLeave={() => setHovered(null)}
                      />
                    );
                  })}
                  <text
                    x={cursorX + 8}
                    y={y + rowH / 2 + 4}
                    className="fill-slate-600 dark:fill-slate-400 font-mono text-[11px] tabular-nums"
                  >
                    {formatValue(d.value)}
                  </text>
                </g>
              );
            }

            const barW = Math.max(2, (d.value / maxVal) * plotW);
            const fill = colorByBar ? CHART_PALETTE[idx % CHART_PALETTE.length] : '#2563EB';

            return (
              <g
                key={d.key}
                className={`transition-opacity duration-150 ${onSelectBar ? 'cursor-pointer' : ''}`}
                opacity={isDimmed ? 0.35 : 1}
                onClick={() => onSelectBar?.(d.key)}
                onMouseEnter={() => setHovered({ idx, x: labelWidth + barW, y: barY, value: d.value })}
                onMouseLeave={() => setHovered(null)}
              >
                <rect
                  x={labelWidth}
                  y={y + 1}
                  width={plotW}
                  height={rowH - 2}
                  className={isHovered ? 'fill-slate-100/70 dark:fill-slate-800/40' : 'fill-transparent'}
                  rx={4}
                />
                <text
                  x={labelWidth - 10}
                  y={y + rowH / 2 + 4}
                  textAnchor="end"
                  className="fill-slate-700 dark:fill-slate-300 text-[12px] font-medium"
                >
                  {d.label.length > 26 ? `${d.label.slice(0, 24)}…` : d.label}
                </text>
                <rect
                  x={labelWidth}
                  y={barY}
                  width={barW}
                  height={barH}
                  fill={fill}
                  rx={3}
                  opacity={isHovered ? 1 : 0.9}
                />
                <text
                  x={labelWidth + barW + 8}
                  y={y + rowH / 2 + 4}
                  className="fill-slate-700 dark:fill-slate-300 font-mono text-[11px] font-medium tabular-nums"
                >
                  {formatValue(d.value)}
                </text>
              </g>
            );
          })}
        </svg>

        {hovered && data[hovered.idx] && (
          <div
            className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
            style={{
              left: Math.min(width - 180, Math.max(12, hovered.x - 40)),
              top: Math.max(0, hovered.y - 46),
            }}
          >
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {data[hovered.idx].label}
            </div>
            <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
              {hovered.series ? `${hovered.series}: ` : ''}
              {formatValue(hovered.value)}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Vertical Orientation
  const padLeft = 56;
  const padRight = 16;
  const padTop = 16;
  const needsAngledLabels = data.length > 8 || data.some((d) => d.label.length > 10);
  const padBottom = needsAngledLabels ? 58 : 30;
  const plotW = Math.max(120, width - padLeft - padRight);
  const plotH = Math.max(100, height - padTop - padBottom);
  const step = plotW / data.length;
  const groupW = Math.max(6, Math.min(54, step * 0.68));

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={width} height={height} className="overflow-visible block">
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

        {data.map((d, idx) => {
          const centerX = padLeft + idx * step + step / 2;
          const startX = centerX - groupW / 2;
          const isDimmed = activeKey !== null && activeKey !== d.key;
          const isHovered = hovered?.idx === idx;
          const showLabel = data.length <= 16 || idx % Math.ceil(data.length / 12) === 0;

          return (
            <g
              key={d.key}
              className={`transition-opacity duration-150 ${onSelectBar ? 'cursor-pointer' : ''}`}
              opacity={isDimmed ? 0.35 : 1}
              onClick={() => onSelectBar?.(d.key)}
            >
              {mode === 'grouped' && d.segments && seriesNames.length > 0 ? (
                seriesNames.map((sName, sIdx) => {
                  const subW = Math.max(2, (groupW - (seriesNames.length - 1) * 2) / seriesNames.length);
                  const segVal = d.segments?.find((s) => s.series === sName)?.value ?? 0;
                  const barH = Math.max(0, (segVal / maxVal) * plotH);
                  const bx = startX + sIdx * (subW + 2);
                  const by = padTop + plotH - barH;
                  return (
                    <rect
                      key={sName}
                      x={bx}
                      y={by}
                      width={subW}
                      height={barH}
                      fill={getSeriesColor(sName, sIdx)}
                      rx={2}
                      onMouseEnter={() => setHovered({ idx, x: bx + subW / 2, y: by, series: sName, value: segVal })}
                      onMouseLeave={() => setHovered(null)}
                    />
                  );
                })
              ) : mode === 'stacked' && d.segments && seriesNames.length > 0 ? (
                (() => {
                  let accH = 0;
                  return seriesNames.map((sName, sIdx) => {
                    const segVal = d.segments?.find((s) => s.series === sName)?.value ?? 0;
                    const barH = Math.max(0, (segVal / maxVal) * plotH);
                    const by = padTop + plotH - accH - barH;
                    accH += barH;
                    return (
                      <rect
                        key={sName}
                        x={startX}
                        y={by}
                        width={groupW}
                        height={barH}
                        fill={getSeriesColor(sName, sIdx)}
                        rx={1}
                        onMouseEnter={() =>
                          setHovered({ idx, x: centerX, y: by, series: sName, value: segVal })
                        }
                        onMouseLeave={() => setHovered(null)}
                      />
                    );
                  });
                })()
              ) : (
                (() => {
                  const barH = Math.max(2, (d.value / maxVal) * plotH);
                  const by = padTop + plotH - barH;
                  const fill = colorByBar ? CHART_PALETTE[idx % CHART_PALETTE.length] : '#2563EB';
                  return (
                    <rect
                      x={startX}
                      y={by}
                      width={groupW}
                      height={barH}
                      fill={fill}
                      rx={3}
                      opacity={isHovered ? 1 : 0.88}
                      onMouseEnter={() => setHovered({ idx, x: centerX, y: by, value: d.value })}
                      onMouseLeave={() => setHovered(null)}
                    />
                  );
                })()
              )}

              {showLabel && (
                <text
                  x={centerX}
                  y={padTop + plotH + 14}
                  textAnchor={needsAngledLabels ? 'end' : 'middle'}
                  transform={
                    needsAngledLabels ? `rotate(-32, ${centerX}, ${padTop + plotH + 14})` : undefined
                  }
                  className="fill-slate-500 dark:fill-slate-400 text-[11px]"
                >
                  {d.label.length > 16 ? `${d.label.slice(0, 14)}…` : d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && data[hovered.idx] && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 190, Math.max(8, hovered.x - 65)),
            top: Math.max(0, hovered.y - 52),
          }}
        >
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {data[hovered.idx].label}
          </div>
          <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            {hovered.series ? `${hovered.series}: ` : ''}
            {formatValue(hovered.value)}
          </div>
          {data[hovered.idx].secondaryLabel && (
            <div className="mt-0.5 text-[11px] text-slate-400">{data[hovered.idx].secondaryLabel}</div>
          )}
        </div>
      )}
    </div>
  );
};
