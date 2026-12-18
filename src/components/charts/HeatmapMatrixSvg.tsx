import React, { useMemo, useState } from 'react';
import { useContainerWidth } from './useContainerWidth';

export interface HeatmapCell {
  rowKey: string;
  colKey: string;
  value: number;
  detail?: string;
}

interface HeatmapMatrixSvgProps {
  rows: { key: string; label: string }[];
  cols: { key: string; label: string }[];
  cells: HeatmapCell[];
  formatValue?: (val: number) => string;
  height?: number;
  onSelectCell?: (rowKey: string, colKey: string) => void;
  tone?: 'blue' | 'teal';
}

export const HeatmapMatrixSvg: React.FC<HeatmapMatrixSvgProps> = ({
  rows,
  cols,
  cells,
  formatValue = (v) => v.toLocaleString('en-US'),
  height = 320,
  onSelectCell,
  tone = 'blue',
}) => {
  const { ref, width } = useContainerWidth(640);
  const [hovered, setHovered] = useState<{
    cell: HeatmapCell;
    rowLabel: string;
    colLabel: string;
    x: number;
    y: number;
  } | null>(null);

  const cellMap = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    for (const c of cells) {
      map.set(`${c.rowKey}::${c.colKey}`, c);
    }
    return map;
  }, [cells]);

  const maxVal = useMemo(() => {
    return Math.max(1, ...cells.map((c) => c.value));
  }, [cells]);

  if (rows.length === 0 || cols.length === 0) {
    return (
      <div
        ref={ref}
        style={{ height }}
        className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
      >
        No matrix data available for current filters.
      </div>
    );
  }

  const labelW = Math.min(185, Math.max(90, Math.floor(width * 0.25)));
  const padTop = 32;
  const padRight = 12;
  const padBottom = 10;
  const cellH = Math.max(28, Math.min(40, Math.floor((height - padTop - padBottom) / rows.length)));
  const totalH = Math.max(height, rows.length * cellH + padTop + padBottom);
  const cellW = Math.max(32, (width - labelW - padRight) / cols.length);

  const getBgColor = (val: number) => {
    if (val === 0) return 'transparent';
    const ratio = Math.min(1, Math.max(0.12, val / maxVal));
    if (tone === 'teal') {
      return `rgba(13, 148, 136, ${(0.12 + ratio * 0.78).toFixed(2)})`;
    }
    return `rgba(37, 99, 235, ${(0.12 + ratio * 0.78).toFixed(2)})`;
  };

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={width} height={totalH} className="overflow-visible block">
        {/* Column headers */}
        {cols.map((col, cIdx) => (
          <text
            key={col.key}
            x={labelW + cIdx * cellW + cellW / 2}
            y={padTop - 10}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-slate-300 text-[11px] font-medium"
          >
            {col.label.length > 12 ? `${col.label.slice(0, 10)}…` : col.label}
          </text>
        ))}

        {/* Rows and cells */}
        {rows.map((row, rIdx) => {
          const y = padTop + rIdx * cellH;
          return (
            <g key={row.key}>
              <text
                x={labelW - 10}
                y={y + cellH / 2 + 4}
                textAnchor="end"
                className="fill-slate-700 dark:fill-slate-300 text-[11px] font-medium"
              >
                {row.label.length > 24 ? `${row.label.slice(0, 22)}…` : row.label}
              </text>
              {cols.map((col, cIdx) => {
                const x = labelW + cIdx * cellW;
                const cell = cellMap.get(`${row.key}::${col.key}`) ?? {
                  rowKey: row.key,
                  colKey: col.key,
                  value: 0,
                };
                const ratio = cell.value / maxVal;
                const highContrastText = ratio > 0.55;

                return (
                  <g
                    key={col.key}
                    className={onSelectCell ? 'cursor-pointer' : undefined}
                    onMouseEnter={() =>
                      setHovered({
                        cell,
                        rowLabel: row.label,
                        colLabel: col.label,
                        x: x + cellW / 2,
                        y,
                      })
                    }
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => onSelectCell?.(row.key, col.key)}
                  >
                    <rect
                      x={x + 2}
                      y={y + 2}
                      width={Math.max(4, cellW - 4)}
                      height={Math.max(4, cellH - 4)}
                      rx={4}
                      fill={getBgColor(cell.value)}
                      className={
                        cell.value === 0
                          ? 'fill-slate-100/70 dark:fill-slate-800/40 stroke-slate-200/70 dark:stroke-slate-800'
                          : 'stroke-white/40 dark:stroke-slate-900/40'
                      }
                    />
                    {cellW >= 46 && cell.value > 0 && (
                      <text
                        x={x + cellW / 2}
                        y={y + cellH / 2 + 4}
                        textAnchor="middle"
                        className={`font-mono text-[10px] tabular-nums pointer-events-none ${
                          highContrastText
                            ? 'fill-white font-medium'
                            : 'fill-slate-800 dark:fill-slate-200'
                        }`}
                      >
                        {formatValue(cell.value)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 190, Math.max(8, hovered.x - 80)),
            top: Math.max(0, hovered.y - 52),
          }}
        >
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {hovered.rowLabel} · {hovered.colLabel}
          </div>
          <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            {formatValue(hovered.cell.value)}
            {hovered.cell.detail ? ` (${hovered.cell.detail})` : ''}
          </div>
        </div>
      )}
    </div>
  );
};
