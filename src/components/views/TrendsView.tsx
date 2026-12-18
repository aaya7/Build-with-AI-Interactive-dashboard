import React, { useMemo, useState } from 'react';
import { MetricKey, SalesRow } from '../../types/sales';
import {
  computeMetric,
  formatCurrency,
  formatFullDate,
  formatMetricValue,
  formatShortDate,
} from '../../utils/salesData';
import { BarChartSvg } from '../charts/BarChartSvg';
import { CalendarHeatmapSvg } from '../charts/CalendarHeatmapSvg';
import { LineAreaChartSvg, LineSeries } from '../charts/LineAreaChartSvg';

interface TrendsViewProps {
  rows: SalesRow[];
}

type Granularity = 'daily' | 'weekly' | 'monthly' | 'dayOfWeek';
type ChartMode = 'area' | 'line' | 'bar';

export const TrendsView: React.FC<TrendsViewProps> = ({ rows }) => {
  const [granularity, setGranularity] = useState<Granularity>('daily');
  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [chartMode, setChartMode] = useState<ChartMode>('area');
  const [showMovingAvg, setShowMovingAvg] = useState<boolean>(true);
  const [showCumulative, setShowCumulative] = useState<boolean>(false);
  const [calendarMetric, setCalendarMetric] = useState<'revenue' | 'items' | 'orders'>('revenue');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const buckets = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: string; rows: SalesRow[] }>();

    for (const r of rows) {
      let key = r.date;
      let label = formatShortDate(r.date);
      let sortKey = r.date;

      if (granularity === 'weekly') {
        key = r.weekStart;
        label = `Wk ${r.weekLabel}`;
        sortKey = r.weekStart;
      } else if (granularity === 'monthly') {
        key = r.monthKey;
        label = r.monthLabel;
        sortKey = r.monthKey;
      } else if (granularity === 'dayOfWeek') {
        key = String(r.dayOfWeekIndex);
        label = r.dayOfWeekLabel;
        sortKey = String(r.dayOfWeekIndex);
      }

      const entry = map.get(key) ?? { label, sortKey, rows: [] };
      entry.rows.push(r);
      map.set(key, entry);
    }

    const sorted = Array.from(map.entries())
      .map(([key, val]) => ({
        key,
        label: val.label,
        sortKey: val.sortKey,
        rows: val.rows,
        value: computeMetric(val.rows, metric),
      }))
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    let running = 0;
    return sorted.map((item, idx) => {
      running += item.value;
      const windowSlice = sorted.slice(Math.max(0, idx - 6), idx + 1);
      const ma7 = windowSlice.reduce((s, w) => s + w.value, 0) / windowSlice.length;
      return {
        ...item,
        cumulative: running,
        ma7,
      };
    });
  }, [rows, granularity, metric]);

  const lineSeries: LineSeries[] = useMemo(() => {
    const mainLabel =
      metric === 'revenue'
        ? 'Revenue'
        : metric === 'items'
        ? 'Items Sold'
        : metric === 'orders'
        ? 'Unique Orders'
        : metric === 'avgItemPrice'
        ? 'Avg Item Price'
        : 'Avg Order Value';

    const list: LineSeries[] = [
      {
        name: showCumulative && (metric === 'revenue' || metric === 'items' || metric === 'orders')
          ? `Cumulative ${mainLabel}`
          : mainLabel,
        color: '#2563EB',
        points: buckets.map((b) => ({
          key: b.key,
          label: b.label,
          value:
            showCumulative && (metric === 'revenue' || metric === 'items' || metric === 'orders')
              ? b.cumulative
              : b.value,
        })),
      },
    ];

    if (showMovingAvg && granularity === 'daily' && !showCumulative) {
      list.push({
        name: '7-Day Moving Avg',
        color: '#D97706',
        dashed: true,
        points: buckets.map((b) => ({
          key: b.key,
          label: b.label,
          value: b.ma7,
        })),
      });
    }

    return list;
  }, [buckets, metric, showMovingAvg, granularity, showCumulative]);

  const monthlySummary = useMemo(() => {
    const map = new Map<string, { label: string; rows: SalesRow[] }>();
    for (const r of rows) {
      const entry = map.get(r.monthKey) ?? { label: r.monthLabel, rows: [] };
      entry.rows.push(r);
      map.set(r.monthKey, entry);
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, { label, rows: mRows }]) => {
        const revenue = mRows.reduce((s, r) => s + r.price, 0);
        const ordersCount = new Set(mRows.map((r) => r.orderNumber)).size;
        const activeDays = new Set(mRows.map((r) => r.date)).size;
        const productRev = new Map<string, number>();
        for (const r of mRows) {
          productRev.set(r.product, (productRev.get(r.product) ?? 0) + r.price);
        }
        const topProduct = Array.from(productRev.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';

        return {
          key,
          label,
          revenue,
          items: mRows.length,
          ordersCount,
          activeDays,
          aov: ordersCount > 0 ? revenue / ordersCount : 0,
          topProduct,
        };
      });
  }, [rows]);

  const selectedDayRows = useMemo(() => {
    if (!selectedDate) return [];
    return rows.filter((r) => r.date === selectedDate);
  }, [rows, selectedDate]);

  return (
    <div className="space-y-6">
      {/* Main Time-Series Explorer */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Time-Series &amp; Cadence Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch time granularity, metric, chart type, and moving average overlay
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity */}
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {[
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'dayOfWeek', label: 'Day of Week' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGranularity(g.id as Granularity)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    granularity === g.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Chart Type */}
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['area', 'line', 'bar'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMode(m)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    chartMode === m
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Metric + Overlay Controls */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'revenue', label: 'Revenue ($)' },
              { id: 'items', label: 'Units Sold' },
              { id: 'orders', label: 'Orders' },
              { id: 'avgOrderValue', label: 'Avg Order Value' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id as MetricKey)}
                className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  metric === m.id
                    ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs">
            {granularity === 'daily' && chartMode !== 'bar' && !showCumulative && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={showMovingAvg}
                  onChange={(e) => setShowMovingAvg(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>7-Day Moving Avg</span>
              </label>
            )}
            {(metric === 'revenue' || metric === 'items' || metric === 'orders') && chartMode !== 'bar' && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={showCumulative}
                  onChange={(e) => setShowCumulative(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Cumulative Total</span>
              </label>
            )}
          </div>
        </div>

        {chartMode === 'bar' ? (
          <BarChartSvg
            data={buckets.map((b) => ({
              key: b.key,
              label: b.label,
              value: b.value,
              secondaryLabel: `${b.rows.length} line items`,
            }))}
            height={300}
            formatValue={(v) => formatMetricValue(v, metric)}
            formatAxis={(v) => formatMetricValue(v, metric, true)}
            onSelectBar={granularity === 'daily' ? (k) => setSelectedDate(k) : undefined}
          />
        ) : (
          <LineAreaChartSvg
            series={lineSeries}
            height={300}
            fillArea={chartMode === 'area'}
            formatValue={(v) => formatMetricValue(v, metric)}
            formatAxis={(v) => formatMetricValue(v, metric, true)}
            onSelectPoint={granularity === 'daily' ? (k) => setSelectedDate(k) : undefined}
          />
        )}
      </div>

      {/* Calendar Heatmap + Day Inspector */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Daily Sales Intensity Calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any date cell to inspect that day&apos;s exact line items
            </p>
          </div>
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {[
              { id: 'revenue', label: 'Revenue' },
              { id: 'items', label: 'Units' },
              { id: 'orders', label: 'Orders' },
            ].map((cm) => (
              <button
                key={cm.id}
                type="button"
                onClick={() => setCalendarMetric(cm.id as 'revenue' | 'items' | 'orders')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  calendarMetric === cm.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {cm.label}
              </button>
            ))}
          </div>
        </div>

        <CalendarHeatmapSvg
          rows={rows}
          metric={calendarMetric}
          selectedDate={selectedDate}
          onSelectDate={(d) => setSelectedDate((prev) => (prev === d ? null : d))}
        />

        {selectedDate && (
          <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Transactions on {formatFullDate(selectedDate)}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              >
                Clear day selection
              </button>
            </div>
            {selectedDayRows.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">No sales recorded on this date.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-2 pr-4 font-medium">Order</th>
                      <th className="py-2 pr-4 font-medium">Product</th>
                      <th className="py-2 pr-4 font-medium">Payment</th>
                      <th className="py-2 text-right font-medium">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {selectedDayRows.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-4 font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                          {r.orderNumber}
                        </td>
                        <td className="py-2 pr-4 text-slate-700 dark:text-slate-200">{r.product}</td>
                        <td className="py-2 pr-4 text-slate-600 dark:text-slate-300">{r.paymentMethod}</td>
                        <td className="py-2 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatCurrency(r.price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Month-over-Month Summary Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Monthly Performance Breakdown
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Month</th>
                <th className="py-2.5 pr-4 text-right font-medium">Active Days</th>
                <th className="py-2.5 pr-4 text-right font-medium">Orders</th>
                <th className="py-2.5 pr-4 text-right font-medium">Units</th>
                <th className="py-2.5 pr-4 text-right font-medium">Avg Order Value</th>
                <th className="py-2.5 pr-4 text-right font-medium">Revenue</th>
                <th className="py-2.5 pl-4 font-medium">Top Product</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {monthlySummary.map((m) => (
                <tr key={m.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{m.label}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {m.activeDays}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {m.ordersCount}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {m.items}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(m.aov)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(m.revenue)}
                  </td>
                  <td className="py-2.5 pl-4 text-slate-700 dark:text-slate-300">{m.topProduct}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
