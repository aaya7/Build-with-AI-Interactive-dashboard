import React, { useMemo, useState } from 'react';
import { getSeriesColor } from '../../utils/salesData';
import { useContainerWidth } from './useContainerWidth';

export interface TreemapItem {
  key: string;
  label: string;
  value: number;
  secondary?: string;
}

interface TreemapSvgProps {
  items: TreemapItem[];
  height?: number;
  formatValue?: (val: number) => string;
  onSelectItem?: (key: string) => void;
  activeKey?: string | null;
}

interface LayoutRect {
  item: TreemapItem;
  idx: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Binary slice-and-dice layout producing clean, well-proportioned rectangles
function computeTreemapRects(
  items: (TreemapItem & { idx: number })[],
  x: number,
  y: number,
  w: number,
  h: number
): LayoutRect[] {
  if (items.length === 0) return [];
  if (items.length === 1) {
    return [{ item: items[0], idx: items[0].idx, x, y, w, h }];
  }

  const total = items.reduce((sum, i) => sum + i.value, 0);
  if (total <= 0) return [];

  let acc = 0;
  let splitIdx = 1;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].value;
    if (acc >= total / 2) {
      splitIdx = i + 1;
      break;
    }
  }

  const firstGroup = items.slice(0, splitIdx);
  const secondGroup = items.slice(splitIdx);
  const firstSum = firstGroup.reduce((s, i) => s + i.value, 0);
  const ratio = firstSum / total;

  if (w >= h) {
    const w1 = w * ratio;
    return [
      ...computeTreemapRects(firstGroup, x, y, w1, h),
      ...computeTreemapRects(secondGroup, x + w1, y, w - w1, h),
    ];
  } else {
    const h1 = h * ratio;
    return [
      ...computeTreemapRects(firstGroup, x, y, w, h1),
      ...computeTreemapRects(secondGroup, x, y + h1, w, h - h1),
    ];
  }
}

export const TreemapSvg: React.FC<TreemapSvgProps> = ({
  items,
  height = 300,
  formatValue = (v) => v.toLocaleString('en-US'),
  onSelectItem,
  activeKey = null,
}) => {
  const { ref, width } = useContainerWidth(640);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const totalValue = useMemo(() => items.reduce((s, i) => s + i.value, 0), [items]);

  const rects = useMemo(() => {
    const sorted = [...items]
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value)
      .map((item, idx) => ({ ...item, idx }));
    return computeTreemapRects(sorted, 0, 0, width, height);
  }, [items, width, height]);

  if (rects.length === 0) {
    return (
      <div
        ref={ref}
        style={{ height }}
        className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400"
      >
        No proportional treemap data available.
      </div>
    );
  }

  const hoveredRect = rects.find((r) => r.item.key === hoveredKey);

  return (
    <div ref={ref} className="relative w-full select-none">
      <svg width={width} height={height} className="block rounded-lg overflow-hidden">
        {rects.map((r) => {
          const gap = 2;
          const rw = Math.max(0, r.w - gap * 2);
          const rh = Math.max(0, r.h - gap * 2);
          const color = getSeriesColor(r.item.label, r.idx);
          const isHovered = hoveredKey === r.item.key;
          const isDimmed = activeKey !== null && activeKey !== r.item.key;
          const share = totalValue > 0 ? (r.item.value / totalValue) * 100 : 0;

          return (
            <g
              key={r.item.key}
              opacity={isDimmed ? 0.35 : 1}
              className={onSelectItem ? 'cursor-pointer' : undefined}
              onMouseEnter={() => setHoveredKey(r.item.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => onSelectItem?.(r.item.key)}
            >
              <rect
                x={r.x + gap}
                y={r.y + gap}
                width={rw}
                height={rh}
                rx={4}
                fill={color}
                fillOpacity={isHovered ? 0.96 : 0.84}
              />
              {rw >= 86 && rh >= 42 && (
                <>
                  <text
                    x={r.x + gap + 10}
                    y={r.y + gap + 20}
                    className="pointer-events-none fill-white text-[12px] font-medium"
                  >
                    {r.item.label.length > Math.floor(rw / 7.5)
                      ? `${r.item.label.slice(0, Math.max(6, Math.floor(rw / 7.5) - 2))}…`
                      : r.item.label}
                  </text>
                  <text
                    x={r.x + gap + 10}
                    y={r.y + gap + 36}
                    className="pointer-events-none fill-white/90 font-mono text-[11px] tabular-nums"
                  >
                    {formatValue(r.item.value)} · {share.toFixed(1)}%
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredRect && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900"
          style={{
            left: Math.min(width - 210, Math.max(8, hoveredRect.x + 10)),
            top: Math.max(8, hoveredRect.y + 10),
          }}
        >
          <div className="font-medium text-slate-900 dark:text-slate-100">{hoveredRect.item.label}</div>
          <div className="mt-0.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
            {formatValue(hoveredRect.item.value)} ·{' '}
            {totalValue > 0 ? ((hoveredRect.item.value / totalValue) * 100).toFixed(1) : '0.0'}%
          </div>
          {hoveredRect.item.secondary && (
            <div className="mt-0.5 text-[11px] text-slate-400">{hoveredRect.item.secondary}</div>
          )}
        </div>
      )}
    </div>
  );
};
