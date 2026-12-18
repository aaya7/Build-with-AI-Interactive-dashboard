import React, { useMemo, useState } from 'react';
import { FilterState, OrderSummary, SalesRow } from '../../types/sales';
import { formatCurrency } from '../../utils/salesData';
import { BarChartSvg } from '../charts/BarChartSvg';
import { HeatmapMatrixSvg } from '../charts/HeatmapMatrixSvg';
import { ScatterBubbleChartSvg } from '../charts/ScatterBubbleChartSvg';
import { TreemapSvg } from '../charts/TreemapSvg';

interface ProductsViewProps {
  rows: SalesRow[];
  orders: OrderSummary[];
  filters: FilterState;
  onUpdateFilters: (next: FilterState) => void;
}

type ProductVizMode = 'bar' | 'scatter' | 'treemap' | 'heatmap';

export const ProductsView: React.FC<ProductsViewProps> = ({
  rows,
  orders,
  filters,
  onUpdateFilters,
}) => {
  const [vizMode, setVizMode] = useState<ProductVizMode>('scatter');
  const [metricChoice, setMetricChoice] = useState<'revenue' | 'units'>('revenue');
  const [sortCol, setSortCol] = useState<'revenue' | 'units' | 'price'>('revenue');

  const productStats = useMemo(() => {
    const totalRev = rows.reduce((s, r) => s + r.price, 0);
    const totalUnits = rows.length;
    const map = new Map<
      string,
      {
        product: string;
        unitPrice: number;
        units: number;
        revenue: number;
        category: string;
        paymentCounts: Map<string, number>;
      }
    >();

    for (const r of rows) {
      const existing = map.get(r.product) ?? {
        product: r.product,
        unitPrice: r.price,
        units: 0,
        revenue: 0,
        category: r.category,
        paymentCounts: new Map<string, number>(),
      };
      existing.units += 1;
      existing.revenue += r.price;
      existing.paymentCounts.set(r.paymentMethod, (existing.paymentCounts.get(r.paymentMethod) ?? 0) + 1);
      map.set(r.product, existing);
    }

    return Array.from(map.values())
      .map((p) => {
        const topPay = Array.from(p.paymentCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
        return {
          ...p,
          revShare: totalRev > 0 ? (p.revenue / totalRev) * 100 : 0,
          unitShare: totalUnits > 0 ? (p.units / totalUnits) * 100 : 0,
          topPayment: topPay,
        };
      })
      .sort((a, b) => {
        if (sortCol === 'units') return b.units - a.units;
        if (sortCol === 'price') return b.unitPrice - a.unitPrice;
        return b.revenue - a.revenue;
      });
  }, [rows, sortCol]);

  const heatmapData = useMemo(() => {
    const methods = Array.from(new Set(rows.map((r) => r.paymentMethod))).sort();
    const products = productStats.map((p) => ({ key: p.product, label: p.product }));
    const cols = methods.map((m) => ({ key: m, label: m }));
    const cells: { rowKey: string; colKey: string; value: number; detail: string }[] = [];

    for (const p of products) {
      for (const m of methods) {
        const matched = rows.filter((r) => r.product === p.key && r.paymentMethod === m);
        const rev = matched.reduce((s, r) => s + r.price, 0);
        cells.push({
          rowKey: p.key,
          colKey: m,
          value: metricChoice === 'revenue' ? rev : matched.length,
          detail: metricChoice === 'revenue' ? `${matched.length} units` : formatCurrency(rev),
        });
      }
    }

    return { rows: products, cols, cells };
  }, [rows, productStats, metricChoice]);

  // Co-occurrence in multi-item orders
  const basketPairs = useMemo(() => {
    const pairMap = new Map<string, { a: string; b: string; count: number; combinedRevenue: number }>();
    for (const o of orders) {
      if (o.items.length < 2) continue;
      const items = [...o.items].sort((x, y) => x.product.localeCompare(y.product));
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const key = `${items[i].product}::${items[j].product}`;
          const existing = pairMap.get(key) ?? {
            a: items[i].product,
            b: items[j].product,
            count: 0,
            combinedRevenue: 0,
          };
          existing.count += 1;
          existing.combinedRevenue += items[i].price + items[j].price;
          pairMap.set(key, existing);
        }
      }
    }
    return Array.from(pairMap.values()).sort((a, b) => b.count - a.count || b.combinedRevenue - a.combinedRevenue);
  }, [orders]);

  const toggleProductFilter = (product: string) => {
    const isCurrent = filters.products.length === 1 && filters.products[0] === product;
    onUpdateFilters({ ...filters, products: isCurrent ? [] : [product] });
  };

  return (
    <div className="space-y-6">
      {/* Main Multi-Mode Product Visualization */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Product Mix &amp; Price-Volume Dynamics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Explore product performance across 4 visual models · Click any item to filter
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {[
                { id: 'scatter', label: 'Price vs. Volume' },
                { id: 'bar', label: 'Ranked Bars' },
                { id: 'treemap', label: 'Treemap' },
                { id: 'heatmap', label: 'Payment Matrix' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVizMode(m.id as ProductVizMode)}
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

            {vizMode !== 'scatter' && (
              <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                {[
                  { id: 'revenue', label: 'Revenue ($)' },
                  { id: 'units', label: 'Units Sold' },
                ].map((mc) => (
                  <button
                    key={mc.id}
                    type="button"
                    onClick={() => setMetricChoice(mc.id as 'revenue' | 'units')}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      metricChoice === mc.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    {mc.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {vizMode === 'scatter' && (
          <ScatterBubbleChartSvg
            points={productStats.map((p) => ({
              key: p.product,
              label: p.product,
              x: p.unitPrice,
              y: p.units,
              size: p.revenue,
              group: p.category,
            }))}
            height={360}
            activeKey={filters.products.length === 1 ? filters.products[0] : null}
            onSelectPoint={toggleProductFilter}
          />
        )}

        {vizMode === 'bar' && (
          <BarChartSvg
            data={productStats.map((p) => ({
              key: p.product,
              label: p.product,
              value: metricChoice === 'revenue' ? p.revenue : p.units,
              secondaryLabel: `${formatCurrency(p.unitPrice)} unit price`,
            }))}
            orientation="horizontal"
            height={390}
            formatValue={(v) => (metricChoice === 'revenue' ? formatCurrency(v) : `${v} units`)}
            formatAxis={(v) => (metricChoice === 'revenue' ? formatCurrency(v, true) : String(Math.round(v)))}
            activeKey={filters.products.length === 1 ? filters.products[0] : null}
            onSelectBar={toggleProductFilter}
          />
        )}

        {vizMode === 'treemap' && (
          <TreemapSvg
            items={productStats.map((p) => ({
              key: p.product,
              label: p.product,
              value: metricChoice === 'revenue' ? p.revenue : p.units,
              secondary: `${formatCurrency(p.unitPrice)} each · ${p.category}`,
            }))}
            height={340}
            formatValue={(v) => (metricChoice === 'revenue' ? formatCurrency(v) : `${v} units`)}
            activeKey={filters.products.length === 1 ? filters.products[0] : null}
            onSelectItem={toggleProductFilter}
          />
        )}

        {vizMode === 'heatmap' && (
          <HeatmapMatrixSvg
            rows={heatmapData.rows}
            cols={heatmapData.cols}
            cells={heatmapData.cells}
            height={390}
            formatValue={(v) => (metricChoice === 'revenue' ? formatCurrency(v, true) : String(v))}
            onSelectCell={(product, method) => {
              onUpdateFilters({
                ...filters,
                products: [product],
                paymentMethods: [method],
              });
            }}
          />
        )}
      </div>

      {/* Bottom Split: Product Performance Table + Multi-Item Co-occurrence */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              SKU Performance Table
            </h2>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Sort by:</span>
              {(['revenue', 'units', 'price'] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setSortCol(col)}
                  className={`rounded px-2 py-0.5 font-medium capitalize ${
                    sortCol === col
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Product</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Unit Price</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Units</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Revenue</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Rev Share</th>
                  <th className="py-2.5 pl-2 font-medium">Top Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {productStats.map((p) => {
                  const isSelected = filters.products.length === 1 && filters.products[0] === p.product;
                  return (
                    <tr
                      key={p.product}
                      onClick={() => toggleProductFilter(p.product)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{p.product}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{p.category}</div>
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrency(p.unitPrice)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {p.units}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(p.revenue)}
                      </td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {p.revShare.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-2 text-slate-600 dark:text-slate-300">{p.topPayment}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Basket Co-Occurrence
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Products frequently paired together inside multi-item orders
            </p>
          </div>
          {basketPairs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No multi-item pairings in the current filtered slice.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {basketPairs.map((pair) => (
                <div key={`${pair.a}-${pair.b}`} className="py-2.5">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {pair.a}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">+ {pair.b}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {pair.count} {pair.count === 1 ? 'order' : 'orders'} ·{' '}
                    {formatCurrency(pair.combinedRevenue)} combined
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
