import React, { useMemo, useState } from 'react';
import { SalesRow } from '../../types/sales';
import { formatCurrency, formatFullDate } from '../../utils/salesData';
import { useContainerWidth } from './useContainerWidth';

interface CalendarHeatmapSvgProps {
  rows: SalesRow[];
  metric: 'revenue' | 'items' | 'orders';
  selectedDate: string | null;
  onSelectDate?: (date: string) => void;
}

interface DayCell {
  date: string;
  weekIdx: number;
  dayIdx: number; // 0 = Mon .. 6 = Sun
  revenue: number;
  items: number;
  orders: number;
  inDatasetRange: boolean;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const CalendarHeatmapSvg: React.FC<CalendarHeatmapSvgProps> = ({
  rows,
  metric,
  selectedDate,
  onSelectDate,
}) => {
  const { ref, width } = useContainerWidth(720);
  const [hovered, setHovered] = useState<DayCell | null>(null);

  const { cells, weeksCount, monthHeaders, maxVal } = useMemo(() => {
    if (rows.length === 0) {
      return { cells: [] as DayCell[], weeksCount: 0, monthHeaders: [] as { weekIdx: number; label: string }[], maxVal: 1 };
    }

    const byDate = new Map<string, { revenue: number; items: number; ordersSet: Set<string> }>();
    let minDate = rows[0].date;
    let maxDate = rows[0].date;

    for (const r of rows) {
      if (r.date < minDate) minDate = r.date;
      if (r.date > maxDate) maxDate = r.date;
      const entry = byDate.get(r.date) ?? { revenue: 0, items: 0, ordersSet: new Set<string>() };
      entry.revenue += r.price;
      entry.items += 1;
      entry.ordersSet.add(r.orderNumber);
      byDate.set(r.date, entry);
    }

    const [sy, sm, sd] = minDate.split('-').map(Number);
    const [ey, em, ed] = maxDate.split('-').map(Number);
    const startUtc = new Date(Date.UTC(sy, sm - 1, sd));
    const endUtc = new Date(Date.UTC(ey, em - 1, ed));

    // Align grid start to Monday of minDate's week
    const startDay = startUtc.getUTCDay();
    const monOffset = startDay === 0 ? -6 : 1 - startDay;
    const gridStart = new Date(startUtc.getTime() + monOffset * 86400000);

    // Align grid end to Sunday of maxDate's week
    const endDay = endUtc.getUTCDay();
    const sunOffset = endDay === 0 ? 0 : 7 - endDay;
    const gridEnd = new Date(endUtc.getTime() + sunOffset * 86400000);

    const list: DayCell[] = [];
    const months: { weekIdx: number; label: string }[] = [];
    let lastMonth = -1;
    let cursor = new Date(gridStart.getTime());
    let dayCounter = 0;

    while (cursor <= gridEnd) {
      const y = cursor.getUTCFullYear();
      const m = cursor.getUTCMonth() + 1;
      const d = cursor.getUTCDate();
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const weekIdx = Math.floor(dayCounter / 7);
      const dayIdx = dayCounter % 7;

      if (dayIdx === 0 && m !== lastMonth) {
        months.push({ weekIdx, label: `${MONTH_NAMES[m - 1]} ${y}` });
        lastMonth = m;
      }

      const agg = byDate.get(iso);
      list.push({
        date: iso,
        weekIdx,
        dayIdx,
        revenue: agg?.revenue ?? 0,
        items: agg?.items ?? 0,
        orders: agg?.ordersSet.size ?? 0,
        inDatasetRange: iso >= minDate && iso <= maxDate,
      });

      cursor = new Date(cursor.getTime() + 86400000);
      dayCounter += 1;
    }

    const totalWeeks = Math.ceil(dayCounter / 7);
    const maxV = Math.max(
      1,
      ...list.map((c) => (metric === 'revenue' ? c.revenue : metric === 'items' ? c.items : c.orders))
    );

    return { cells: list, weeksCount: totalWeeks, monthHeaders: months, maxVal: maxV };
  }, [rows, metric]);

  if (cells.length === 0) {
    return (
      <div ref={ref} className="flex h-44 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No daily calendar data matches the current filters.
      </div>
    );
  }

  const labelW = 36;
  const padTop = 24;
  const gap = 5;
  const maxCellW = Math.floor((width - labelW - 16) / Math.max(1, weeksCount)) - gap;
  const cellSize = Math.max(20, Math.min(44, maxCellW));
  const svgW = labelW + weeksCount * (cellSize + gap) + 12;
  const svgH = padTop + 7 * (cellSize + gap) + 8;

  const getValue = (c: DayCell) => (metric === 'revenue' ? c.revenue : metric === 'items' ? c.items : c.orders);

  return (
    <div ref={ref} className="relative w-full overflow-x-auto select-none">
      <svg width={Math.max(width, svgW)} height={svgH} className="block">
        {monthHeaders.map((mh) => (
          <text
            key={`${mh.label}-${mh.weekIdx}`}
            x={labelW + mh.weekIdx * (cellSize + gap)}
            y={14}
            className="fill-slate-600 dark:fill-slate-300 text-[11px] font-medium"
          >
            {mh.label}
          </text>
        ))}

        {DAY_LABELS.map((dl, idx) => (
          <text
            key={dl}
            x={labelW - 8}
            y={padTop + idx * (cellSize + gap) + cellSize / 2 + 4}
            textAnchor="end"
            className="fill-slate-400 dark:fill-slate-500 text-[11px]"
          >
            {dl}
          </text>
        ))}

        {cells.map((c) => {
          const x = labelW + c.weekIdx * (cellSize + gap);
          const y = padTop + c.dayIdx * (cellSize + gap);
          const val = getValue(c);
          const ratio = val / maxVal;
          const isSelected = selectedDate === c.date;

          let fillColor = undefined;
          if (val > 0) {
            fillColor = `rgba(37, 99, 235, ${(0.18 + ratio * 0.78).toFixed(2)})`;
          }

          return (
            <g
              key={c.date}
              className={onSelectDate && c.inDatasetRange ? 'cursor-pointer' : undefined}
              onMouseEnter={() => setHovered(c)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => c.inDatasetRange && onSelectDate?.(c.date)}
            >
              <rect
                x={x}
                y={y}
                width={cellSize}
                height={cellSize}
                rx={5}
                fill={fillColor}
                className={
                  val === 0
                    ? c.inDatasetRange
                      ? 'fill-slate-100 dark:fill-slate-800/70 stroke-slate-200 dark:stroke-slate-700/60'
                      : 'fill-slate-50 dark:fill-slate-900/40 stroke-slate-100 dark:stroke-slate-800/40'
                    : isSelected
                    ? 'stroke-slate-900 dark:stroke-white'
                    : 'stroke-transparent'
                }
                strokeWidth={isSelected ? 2 : 1}
              />
              {cellSize >= 28 && val > 0 && (
                <text
                  x={x + cellSize / 2}
                  y={y + cellSize / 2 + 4}
                  textAnchor="middle"
                  className={`pointer-events-none font-mono text-[10px] tabular-nums ${
                    ratio > 0.5 ? 'fill-white font-medium' : 'fill-slate-800 dark:fill-slate-200'
                  }`}
                >
                  {metric === 'revenue' ? `$${Math.round(val)}` : val}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-medium text-slate-900 dark:text-slate-100">
            {formatFullDate(hovered.date)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatCurrency(hovered.revenue)} revenue</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{hovered.items} items</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{hovered.orders} orders</span>
        </div>
      )}
    </div>
  );
};
