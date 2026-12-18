import React, { useMemo, useState } from 'react';
import { FilterState, OrderSummary, SalesRow } from '../../types/sales';
import { formatCurrency } from '../../utils/salesData';
import { BarChartSvg } from '../charts/BarChartSvg';
import { DonutChartSvg } from '../charts/DonutChartSvg';

interface PaymentsViewProps {
  rows: SalesRow[];
  orders: OrderSummary[];
  filters: FilterState;
  onUpdateFilters: (next: FilterState) => void;
}

type PayVizMode = 'donut' | 'weekly-stacked' | 'monthly-grouped';

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  rows,
  orders,
  filters,
  onUpdateFilters,
}) => {
  const [vizMode, setVizMode] = useState<PayVizMode>('weekly-stacked');
  const [metric, setMetric] = useState<'revenue' | 'items'>('revenue');

  const paymentMethods = useMemo(
    () => Array.from(new Set(rows.map((r) => r.paymentMethod))).sort(),
    [rows]
  );

  const methodTotals = useMemo(() => {
    const totalRev = rows.reduce((s, r) => s + r.price, 0);
    const map = new Map<string, { revenue: number; items: number; orders: Set<string> }>();

    for (const r of rows) {
      const entry = map.get(r.paymentMethod) ?? { revenue: 0, items: 0, orders: new Set<string>() };
      entry.revenue += r.price;
      entry.items += 1;
      entry.orders.add(r.orderNumber);
      map.set(r.paymentMethod, entry);
    }

    return Array.from(map.entries())
      .map(([method, agg]) => ({
        method,
        revenue: agg.revenue,
        items: agg.items,
        orders: agg.orders.size,
        avgItem: agg.items > 0 ? agg.revenue / agg.items : 0,
        share: totalRev > 0 ? (agg.revenue / totalRev) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [rows]);

  const weeklyStackedData = useMemo(() => {
    const map = new Map<string, { label: string; rows: SalesRow[] }>();
    for (const r of rows) {
      const entry = map.get(r.weekStart) ?? { label: `Wk ${r.weekLabel}`, rows: [] };
      entry.rows.push(r);
      map.set(r.weekStart, entry);
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([weekStart, { label, rows: wRows }]) => {
        const segments = paymentMethods.map((m) => {
          const matched = wRows.filter((r) => r.paymentMethod === m);
          const val =
            metric === 'revenue' ? matched.reduce((s, r) => s + r.price, 0) : matched.length;
          return { series: m, value: val };
        });
        const total = segments.reduce((s, seg) => s + seg.value, 0);
        return { key: weekStart, label, value: total, segments };
      });
  }, [rows, paymentMethods, metric]);

  const monthlyGroupedData = useMemo(() => {
    const map = new Map<string, { label: string; rows: SalesRow[] }>();
    for (const r of rows) {
      const entry = map.get(r.monthKey) ?? { label: r.monthLabel, rows: [] };
      entry.rows.push(r);
      map.set(r.monthKey, entry);
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([monthKey, { label, rows: mRows }]) => {
        const segments = paymentMethods.map((m) => {
          const matched = mRows.filter((r) => r.paymentMethod === m);
          const val =
            metric === 'revenue' ? matched.reduce((s, r) => s + r.price, 0) : matched.length;
          return { series: m, value: val };
        });
        const total = segments.reduce((s, seg) => s + seg.value, 0);
        return { key: monthKey, label, value: total, segments };
      });
  }, [rows, paymentMethods, metric]);

  // Order Value Distribution Histogram
  const orderValueBuckets = useMemo(() => {
    const defs = [
      { key: 'under-80', label: '< $80', min: 0, max: 79.99 },
      { key: '80-99', label: '$80–$99', min: 80, max: 99.99 },
      { key: '100-149', label: '$100–$149', min: 100, max: 149.99 },
      { key: '150-plus', label: '$150+', min: 150, max: Infinity },
    ];
    return defs.map((b) => {
      const matched = orders.filter((o) => o.totalValue >= b.min && o.totalValue <= b.max);
      const rev = matched.reduce((s, o) => s + o.totalValue, 0);
      return {
        key: b.key,
        label: b.label,
        value: matched.length,
        secondaryLabel: `${formatCurrency(rev)} order total`,
      };
    });
  }, [orders]);

  const basketStats = useMemo(() => {
    const single = orders.filter((o) => !o.isMultiItem);
    const multi = orders.filter((o) => o.isMultiItem);
    const splitPay = orders.filter((o) => o.isSplitPayment);
    const singleRev = single.reduce((s, o) => s + o.totalValue, 0);
    const multiRev = multi.reduce((s, o) => s + o.totalValue, 0);
    return {
      singleCount: single.length,
      singleRev,
      singleAov: single.length > 0 ? singleRev / single.length : 0,
      multiCount: multi.length,
      multiRev,
      multiAov: multi.length > 0 ? multiRev / multi.length : 0,
      splitPay,
    };
  }, [orders]);

  const toggleMethod = (method: string) => {
    const exists = filters.paymentMethods.includes(method);
    const next = exists
      ? filters.paymentMethods.filter((m) => m !== method)
      : [...filters.paymentMethods, method];
    onUpdateFilters({ ...filters, paymentMethods: next });
  };

  return (
    <div className="space-y-6">
      {/* Main Payment Visualization */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Payment Method Dynamics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare share, weekly stacked volume, and monthly grouped performance
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {[
                { id: 'weekly-stacked', label: 'Weekly Stacked' },
                { id: 'monthly-grouped', label: 'Monthly Grouped' },
                { id: 'donut', label: 'Share Donut' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVizMode(m.id as PayVizMode)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    vizMode === m.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {[
                { id: 'revenue', label: 'Revenue ($)' },
                { id: 'items', label: 'Line Items' },
              ].map((mc) => (
                <button
                  key={mc.id}
                  type="button"
                  onClick={() => setMetric(mc.id as 'revenue' | 'items')}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    metric === mc.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {mc.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {vizMode === 'donut' && (
          <DonutChartSvg
            slices={methodTotals.map((m) => ({
              key: m.method,
              label: m.method,
              value: metric === 'revenue' ? m.revenue : m.items,
            }))}
            size={220}
            centerLabel={metric === 'revenue' ? 'Total Revenue' : 'Total Items'}
            centerValue={
              metric === 'revenue'
                ? formatCurrency(
                    methodTotals.reduce((s, m) => s + m.revenue, 0),
                    true
                  )
                : String(rows.length)
            }
            formatValue={(v) => (metric === 'revenue' ? formatCurrency(v) : `${v} items`)}
            activeKey={filters.paymentMethods.length === 1 ? filters.paymentMethods[0] : null}
            onSelectSlice={toggleMethod}
          />
        )}

        {vizMode === 'weekly-stacked' && (
          <BarChartSvg
            data={weeklyStackedData}
            seriesNames={paymentMethods}
            mode="stacked"
            height={300}
            formatValue={(v) => (metric === 'revenue' ? formatCurrency(v) : `${v} items`)}
            formatAxis={(v) => (metric === 'revenue' ? formatCurrency(v, true) : String(Math.round(v)))}
          />
        )}

        {vizMode === 'monthly-grouped' && (
          <BarChartSvg
            data={monthlyGroupedData}
            seriesNames={paymentMethods}
            mode="grouped"
            height={300}
            formatValue={(v) => (metric === 'revenue' ? formatCurrency(v) : `${v} items`)}
            formatAxis={(v) => (metric === 'revenue' ? formatCurrency(v, true) : String(Math.round(v)))}
          />
        )}

        {vizMode !== 'donut' && paymentMethods.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            {methodTotals.map((m) => {
              const active = filters.paymentMethods.includes(m.method);
              return (
                <button
                  key={m.method}
                  type="button"
                  onClick={() => toggleMethod(m.method)}
                  className={`flex items-center gap-2 rounded px-2 py-1 transition-colors ${
                    active ? 'bg-slate-100 dark:bg-slate-800' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{
                      backgroundColor:
                        m.method === 'Credit Card'
                          ? '#2563EB'
                          : m.method === 'Debit Card'
                          ? '#0D9488'
                          : m.method === 'eWallet'
                          ? '#7C3AED'
                          : '#D97706',
                    }}
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-200">{m.method}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatCurrency(m.revenue)} ({m.share.toFixed(1)}%)
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Split: Order Value Histogram + Basket & Split-Payment Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Order Value Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Number of orders grouped by total basket value
            </p>
          </div>
          <BarChartSvg
            data={orderValueBuckets}
            height={240}
            formatValue={(v) => `${v} orders`}
            formatAxis={(v) => String(Math.round(v))}
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Basket Structure &amp; Split-Payment Orders
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Comparison of single-item vs. multi-item orders and mixed tender checkouts
          </p>

          <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            <div className="p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Single-Item Orders</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {basketStats.singleCount} orders
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatCurrency(basketStats.singleRev)} · AOV {formatCurrency(basketStats.singleAov)}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Multi-Item Orders</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {basketStats.multiCount} orders
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatCurrency(basketStats.multiRev)} · AOV {formatCurrency(basketStats.multiAov)}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              Split-Payment Orders ({basketStats.splitPay.length})
            </div>
            {basketStats.splitPay.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No split-payment orders in the current slice.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                {basketStats.splitPay.map((o) => (
                  <div key={o.orderNumber} className="flex items-center justify-between py-1.5 text-xs">
                    <div>
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {o.orderNumber}
                      </span>
                      <span className="mx-1.5 text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {o.paymentMethods.join(' + ')}
                      </span>
                    </div>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatCurrency(o.totalValue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
