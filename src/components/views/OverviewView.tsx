import React, { useMemo, useState } from 'react';
import { FilterState, OrderSummary, SalesRow } from '../../types/sales';
import { formatCurrency, formatShortDate } from '../../utils/salesData';
import { BarChartSvg } from '../charts/BarChartSvg';
import { DonutChartSvg } from '../charts/DonutChartSvg';
import { LineAreaChartSvg } from '../charts/LineAreaChartSvg';

interface OverviewViewProps {
  rows: SalesRow[];
  orders: OrderSummary[];
  filters: FilterState;
  onUpdateFilters: (next: FilterState) => void;
  onNavigateTab: (tab: 'trends' | 'products' | 'payments' | 'studio' | 'ledger') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  rows,
  orders,
  filters,
  onUpdateFilters,
  onNavigateTab,
}) => {
  const [trendMode, setTrendMode] = useState<'area' | 'bar' | 'cumulative'>('area');
  const [trendGranularity, setTrendGranularity] = useState<'daily' | 'weekly'>('daily');

  const kpis = useMemo(() => {
    const totalRevenue = rows.reduce((s, r) => s + r.price, 0);
    const totalItems = rows.length;
    const totalOrders = orders.length;
    const multiItemOrders = orders.filter((o) => o.isMultiItem).length;
    const splitPaymentOrders = orders.filter((o) => o.isSplitPayment).length;
    const uniqueDays = new Set(rows.map((r) => r.date)).size;
    const avgItemPrice = totalItems > 0 ? totalRevenue / totalItems : 0;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const avgDailyRev = uniqueDays > 0 ? totalRevenue / uniqueDays : 0;

    return {
      totalRevenue,
      totalItems,
      totalOrders,
      multiItemOrders,
      splitPaymentOrders,
      uniqueDays,
      avgItemPrice,
      avgOrderValue,
      avgDailyRev,
    };
  }, [rows, orders]);

  const trendPoints = useMemo(() => {
    const grouped = new Map<string, { label: string; revenue: number; orders: Set<string>; items: number }>();

    for (const r of rows) {
      const key = trendGranularity === 'daily' ? r.date : r.weekStart;
      const label = trendGranularity === 'daily' ? formatShortDate(r.date) : `Wk ${r.weekLabel}`;
      const existing = grouped.get(key) ?? { label, revenue: 0, orders: new Set<string>(), items: 0 };
      existing.revenue += r.price;
      existing.orders.add(r.orderNumber);
      existing.items += 1;
      grouped.set(key, existing);
    }

    const sorted = Array.from(grouped.entries()).sort((a, b) => a[0].localeCompare(b[0]));

    let runningTotal = 0;
    return sorted.map(([key, agg]) => {
      runningTotal += agg.revenue;
      return {
        key,
        label: agg.label,
        revenue: agg.revenue,
        cumulative: runningTotal,
        orders: agg.orders.size,
        items: agg.items,
      };
    });
  }, [rows, trendGranularity]);

  const productBars = useMemo(() => {
    const map = new Map<string, { revenue: number; units: number }>();
    for (const r of rows) {
      const cur = map.get(r.product) ?? { revenue: 0, units: 0 };
      cur.revenue += r.price;
      cur.units += 1;
      map.set(r.product, cur);
    }
    return Array.from(map.entries())
      .map(([product, agg]) => ({
        key: product,
        label: product,
        value: agg.revenue,
        secondaryLabel: `${agg.units} units sold`,
      }))
      .sort((a, b) => b.value - a.value);
  }, [rows]);

  const paymentSlices = useMemo(() => {
    const map = new Map<string, { revenue: number; count: number }>();
    for (const r of rows) {
      const cur = map.get(r.paymentMethod) ?? { revenue: 0, count: 0 };
      cur.revenue += r.price;
      cur.count += 1;
      map.set(r.paymentMethod, cur);
    }
    return Array.from(map.entries())
      .map(([method, agg]) => ({
        key: method,
        label: method,
        value: agg.revenue,
        secondary: `${agg.count} items`,
      }))
      .sort((a, b) => b.value - a.value);
  }, [rows]);

  const weekdayBars = useMemo(() => {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totals = new Array(7).fill(0);
    const counts = new Array(7).fill(0);
    for (const r of rows) {
      totals[r.dayOfWeekIndex] += r.price;
      counts[r.dayOfWeekIndex] += 1;
    }
    return labels.map((label, idx) => ({
      key: String(idx),
      label,
      value: totals[idx],
      secondaryLabel: `${counts[idx]} items sold`,
    }));
  }, [rows]);

  const handleToggleProduct = (product: string) => {
    const current = filters.products;
    const exists = current.length === 1 && current[0] === product;
    onUpdateFilters({ ...filters, products: exists ? [] : [product] });
  };

  const handleTogglePayment = (method: string) => {
    const exists = filters.paymentMethods.includes(method);
    const next = exists
      ? filters.paymentMethods.filter((m) => m !== method)
      : [...filters.paymentMethods, method];
    onUpdateFilters({ ...filters, paymentMethods: next });
  };

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Revenue</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {formatCurrency(kpis.totalRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatCurrency(kpis.avgDailyRev)} / active day · {kpis.uniqueDays} days
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Unique Orders</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {kpis.totalOrders.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {kpis.multiItemOrders} multi-item · {kpis.splitPaymentOrders} split-pay
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Units Sold</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {kpis.totalItems.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {kpis.totalOrders > 0 ? (kpis.totalItems / kpis.totalOrders).toFixed(2) : '0.00'} items / order
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Order Value</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {formatCurrency(kpis.avgOrderValue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatCurrency(kpis.avgItemPrice)} avg item price
          </div>
        </div>
      </div>

      {/* Focal Anchor: Revenue Trajectory */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Revenue Trajectory
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sales performance across the selected window · Click Time &amp; Trends for calendar heatmaps
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(['daily', 'weekly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setTrendGranularity(g)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                    trendGranularity === g
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {[
                { id: 'area', label: 'Area' },
                { id: 'bar', label: 'Bar' },
                { id: 'cumulative', label: 'Cumulative' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTrendMode(m.id as 'area' | 'bar' | 'cumulative')}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    trendMode === m.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {trendMode === 'bar' ? (
          <BarChartSvg
            data={trendPoints.map((pt) => ({
              key: pt.key,
              label: pt.label,
              value: pt.revenue,
              secondaryLabel: `${pt.orders} orders · ${pt.items} items`,
            }))}
            height={280}
            formatValue={(v) => formatCurrency(v)}
            formatAxis={(v) => formatCurrency(v, true)}
          />
        ) : (
          <LineAreaChartSvg
            series={[
              {
                name: trendMode === 'cumulative' ? 'Cumulative Revenue' : 'Revenue',
                color: '#2563EB',
                points: trendPoints.map((pt) => ({
                  key: pt.key,
                  label: pt.label,
                  value: trendMode === 'cumulative' ? pt.cumulative : pt.revenue,
                })),
              },
            ]}
            height={280}
            fillArea={true}
            formatValue={(v) => formatCurrency(v)}
            formatAxis={(v) => formatCurrency(v, true)}
          />
        )}
      </div>

      {/* 2-Column Analytical Split: Product Mix + Payment Mix */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Revenue by Product
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any product bar to filter the dashboard
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap shrink-0"
            >
              Product Matrix →
            </button>
          </div>
          <BarChartSvg
            data={productBars}
            orientation="horizontal"
            height={360}
            formatValue={(v) => formatCurrency(v)}
            formatAxis={(v) => formatCurrency(v, true)}
            activeKey={filters.products.length === 1 ? filters.products[0] : null}
            onSelectBar={handleToggleProduct}
            colorByBar={false}
          />
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Payment Method Share
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click a slice or row to filter
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('payments')}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap shrink-0"
              >
                Basket Analysis →
              </button>
            </div>
            <DonutChartSvg
              slices={paymentSlices}
              size={190}
              centerLabel="Total Revenue"
              centerValue={formatCurrency(kpis.totalRevenue, true)}
              formatValue={(v) => formatCurrency(v)}
              activeKey={filters.paymentMethods.length === 1 ? filters.paymentMethods[0] : null}
              onSelectSlice={handleTogglePayment}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Day-of-Week Revenue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sales cadence Monday through Sunday
              </p>
            </div>
            <BarChartSvg
              data={weekdayBars}
              height={195}
              formatValue={(v) => formatCurrency(v)}
              formatAxis={(v) => formatCurrency(v, true)}
              colorByBar={false}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
