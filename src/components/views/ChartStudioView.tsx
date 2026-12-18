import React, { useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, Trash2 } from 'lucide-react';
import {
  ChartType,
  DimensionKey,
  MetricKey,
  SalesRow,
  SavedChartPreset,
} from '../../types/sales';
import {
  computeMetric,
  formatMetricValue,
  getDimensionInfo,
  getSeriesColor,
} from '../../utils/salesData';
import { BarChartSvg } from '../charts/BarChartSvg';
import { DonutChartSvg } from '../charts/DonutChartSvg';
import { HeatmapMatrixSvg } from '../charts/HeatmapMatrixSvg';
import { LineAreaChartSvg, LineSeries } from '../charts/LineAreaChartSvg';
import { TreemapSvg } from '../charts/TreemapSvg';

interface ChartStudioViewProps {
  rows: SalesRow[];
}

type StudioChartType =
  | 'bar'
  | 'hbar'
  | 'stacked-bar'
  | 'grouped-bar'
  | 'line'
  | 'area'
  | 'donut'
  | 'treemap'
  | 'heatmap';

type BreakdownKey = 'none' | 'paymentMethod' | 'priceTier' | 'month' | 'category';

const STORAGE_KEY = 'ledger_custom_chart_presets_v1';

const DIMENSION_OPTIONS: { id: DimensionKey; label: string }[] = [
  { id: 'product', label: 'Product' },
  { id: 'paymentMethod', label: 'Payment Method' },
  { id: 'date', label: 'Date (Daily)' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'dayOfWeek', label: 'Day of Week' },
  { id: 'priceTier', label: 'Price Tier' },
  { id: 'category', label: 'Apparel Category' },
];

const METRIC_OPTIONS: { id: MetricKey; label: string }[] = [
  { id: 'revenue', label: 'Total Revenue ($)' },
  { id: 'items', label: 'Units Sold' },
  { id: 'orders', label: 'Unique Orders' },
  { id: 'avgOrderValue', label: 'Avg Order Value ($)' },
  { id: 'avgItemPrice', label: 'Avg Item Price ($)' },
];

const BREAKDOWN_OPTIONS: { id: BreakdownKey; label: string }[] = [
  { id: 'none', label: 'None (Single Series)' },
  { id: 'paymentMethod', label: 'Payment Method' },
  { id: 'priceTier', label: 'Price Tier' },
  { id: 'month', label: 'Month' },
  { id: 'category', label: 'Apparel Category' },
];

const BUILTIN_RECIPES: {
  label: string;
  chartType: StudioChartType;
  dimension: DimensionKey;
  metric: MetricKey;
  breakdown: BreakdownKey;
  sortOrder: 'natural' | 'desc' | 'asc';
}[] = [
  {
    label: 'Weekly Revenue by Payment',
    chartType: 'stacked-bar',
    dimension: 'week',
    metric: 'revenue',
    breakdown: 'paymentMethod',
    sortOrder: 'natural',
  },
  {
    label: 'Category × Payment Heatmap',
    chartType: 'heatmap',
    dimension: 'category',
    metric: 'revenue',
    breakdown: 'paymentMethod',
    sortOrder: 'desc',
  },
  {
    label: 'Product Revenue Treemap',
    chartType: 'treemap',
    dimension: 'product',
    metric: 'revenue',
    breakdown: 'none',
    sortOrder: 'desc',
  },
  {
    label: 'Day-of-Week Avg Order Value',
    chartType: 'bar',
    dimension: 'dayOfWeek',
    metric: 'avgOrderValue',
    breakdown: 'none',
    sortOrder: 'natural',
  },
  {
    label: 'Monthly Units by Price Tier',
    chartType: 'grouped-bar',
    dimension: 'month',
    metric: 'items',
    breakdown: 'priceTier',
    sortOrder: 'natural',
  },
];

export const ChartStudioView: React.FC<ChartStudioViewProps> = ({ rows }) => {
  const [chartType, setChartType] = useState<StudioChartType>('stacked-bar');
  const [dimension, setDimension] = useState<DimensionKey>('week');
  const [metric, setMetric] = useState<MetricKey>('revenue');
  const [breakdown, setBreakdown] = useState<BreakdownKey>('paymentMethod');
  const [sortOrder, setSortOrder] = useState<'natural' | 'desc' | 'asc'>('natural');
  const [presetName, setPresetName] = useState('');
  const [savedPresets, setSavedPresets] = useState<SavedChartPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedChartPreset[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPresets));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedPresets]);

  // Enforce a valid breakdown when selecting stacked/grouped/heatmap
  const effectiveBreakdown: BreakdownKey =
    (chartType === 'stacked-bar' || chartType === 'grouped-bar' || chartType === 'heatmap') &&
    breakdown === 'none'
      ? 'paymentMethod'
      : breakdown;

  const aggregated = useMemo(() => {
    const dimMap = new Map<string, { label: string; sortKey: string; rows: SalesRow[] }>();

    for (const r of rows) {
      const info = getDimensionInfo(r, dimension);
      const entry = dimMap.get(info.key) ?? { label: info.label, sortKey: info.sortKey, rows: [] };
      entry.rows.push(r);
      dimMap.set(info.key, entry);
    }

    const seriesSet = new Map<string, string>(); // key -> sortKey
    if (effectiveBreakdown !== 'none') {
      for (const r of rows) {
        const sInfo = getDimensionInfo(r, effectiveBreakdown);
        seriesSet.set(sInfo.label, sInfo.sortKey);
      }
    }

    const seriesNames = Array.from(seriesSet.entries())
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map((e) => e[0]);

    const items = Array.from(dimMap.entries()).map(([key, bucket]) => {
      const totalVal = computeMetric(bucket.rows, metric);
      const segments =
        effectiveBreakdown === 'none'
          ? []
          : seriesNames.map((sName) => {
              const matching = bucket.rows.filter(
                (r) => getDimensionInfo(r, effectiveBreakdown).label === sName
              );
              return { series: sName, value: computeMetric(matching, metric) };
            });

      return {
        key,
        label: bucket.label,
        sortKey: bucket.sortKey,
        value: totalVal,
        rowCount: bucket.rows.length,
        segments,
      };
    });

    items.sort((a, b) => {
      if (sortOrder === 'desc') return b.value - a.value;
      if (sortOrder === 'asc') return a.value - b.value;
      return a.sortKey.localeCompare(b.sortKey);
    });

    return { items, seriesNames };
  }, [rows, dimension, metric, effectiveBreakdown, sortOrder]);

  const handleSavePreset = () => {
    const clean = presetName.trim();
    if (!clean) return;
    const mappedType: ChartType =
      chartType === 'hbar' ? 'bar' : (chartType as ChartType);
    const next: SavedChartPreset = {
      id: `${Date.now()}`,
      name: clean,
      chartType: mappedType,
      dimension,
      metric,
      breakdown: effectiveBreakdown,
      sortOrder,
      createdAt: new Date().toISOString(),
    };
    setSavedPresets((prev) => [next, ...prev]);
    setPresetName('');
  };

  const applyPreset = (p: {
    chartType: string;
    dimension: DimensionKey;
    metric: MetricKey;
    breakdown: BreakdownKey;
    sortOrder: 'natural' | 'desc' | 'asc';
  }) => {
    setChartType(p.chartType as StudioChartType);
    setDimension(p.dimension);
    setMetric(p.metric);
    setBreakdown(p.breakdown);
    setSortOrder(p.sortOrder);
  };

  const lineSeriesList: LineSeries[] = useMemo(() => {
    if (effectiveBreakdown === 'none') {
      return [
        {
          name: METRIC_OPTIONS.find((m) => m.id === metric)?.label ?? 'Metric',
          color: '#2563EB',
          points: aggregated.items.map((item) => ({
            key: item.key,
            label: item.label,
            value: item.value,
          })),
        },
      ];
    }

    return aggregated.seriesNames.map((sName, idx) => ({
      name: sName,
      color: getSeriesColor(sName, idx),
      points: aggregated.items.map((item) => ({
        key: item.key,
        label: item.label,
        value: item.segments.find((s) => s.series === sName)?.value ?? 0,
      })),
    }));
  }, [aggregated, effectiveBreakdown, metric]);

  const totalOverviewValue = useMemo(() => computeMetric(rows, metric), [rows, metric]);

  return (
    <div className="space-y-6">
      {/* Configuration Studio */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Custom Chart Studio
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Combine any chart geometry, axis dimension, metric, and series breakdown
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Name this chart preset..."
              className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              disabled={!presetName.trim()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save View
            </button>
          </div>
        </div>

        {/* Starter Recipes */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-4 dark:border-slate-800">
          <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">Quick Recipes:</span>
          {BUILTIN_RECIPES.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => applyPreset(r)}
              className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Chart Type
            </label>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value as StudioChartType)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="bar">Vertical Bar</option>
              <option value="hbar">Horizontal Bar</option>
              <option value="stacked-bar">Stacked Bar</option>
              <option value="grouped-bar">Grouped Bar</option>
              <option value="line">Line Chart</option>
              <option value="area">Area Chart</option>
              <option value="donut">Donut Share</option>
              <option value="treemap">Proportional Treemap</option>
              <option value="heatmap">Matrix Heatmap</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Primary Dimension
            </label>
            <select
              value={dimension}
              onChange={(e) => setDimension(e.target.value as DimensionKey)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {DIMENSION_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Measure / Metric
            </label>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as MetricKey)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {METRIC_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Color Breakdown
            </label>
            <select
              value={effectiveBreakdown}
              onChange={(e) => setBreakdown(e.target.value as BreakdownKey)}
              disabled={chartType === 'donut' || chartType === 'treemap'}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {BREAKDOWN_OPTIONS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Sort Order
            </label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'natural' | 'desc' | 'asc')}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="natural">Natural / Chronological</option>
              <option value="desc">Value: High to Low</option>
              <option value="asc">Value: Low to High</option>
            </select>
          </div>
        </div>
      </div>

      {/* Rendered Custom Canvas */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {METRIC_OPTIONS.find((m) => m.id === metric)?.label} by{' '}
            {DIMENSION_OPTIONS.find((d) => d.id === dimension)?.label}
            {effectiveBreakdown !== 'none' &&
              chartType !== 'donut' &&
              chartType !== 'treemap' &&
              ` · Split by ${BREAKDOWN_OPTIONS.find((b) => b.id === effectiveBreakdown)?.label}`}
          </div>
          <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {aggregated.items.length} groups · Overall:{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {formatMetricValue(totalOverviewValue, metric)}
            </span>
          </div>
        </div>

        {(chartType === 'bar' ||
          chartType === 'hbar' ||
          chartType === 'stacked-bar' ||
          chartType === 'grouped-bar') && (
          <BarChartSvg
            data={aggregated.items.map((item) => ({
              key: item.key,
              label: item.label,
              value: item.value,
              secondaryLabel: `${item.rowCount} line items`,
              segments: item.segments,
            }))}
            seriesNames={aggregated.seriesNames}
            mode={
              chartType === 'stacked-bar'
                ? 'stacked'
                : chartType === 'grouped-bar'
                ? 'grouped'
                : 'simple'
            }
            orientation={chartType === 'hbar' ? 'horizontal' : 'vertical'}
            height={chartType === 'hbar' ? Math.max(300, aggregated.items.length * 34) : 340}
            formatValue={(v) => formatMetricValue(v, metric)}
            formatAxis={(v) => formatMetricValue(v, metric, true)}
            colorByBar={chartType === 'bar' || chartType === 'hbar'}
          />
        )}

        {(chartType === 'line' || chartType === 'area') && (
          <LineAreaChartSvg
            series={lineSeriesList}
            height={340}
            fillArea={chartType === 'area' && effectiveBreakdown === 'none'}
            formatValue={(v) => formatMetricValue(v, metric)}
            formatAxis={(v) => formatMetricValue(v, metric, true)}
          />
        )}

        {chartType === 'donut' && (
          <DonutChartSvg
            slices={aggregated.items.map((i) => ({
              key: i.key,
              label: i.label,
              value: i.value,
            }))}
            size={230}
            centerLabel={METRIC_OPTIONS.find((m) => m.id === metric)?.label ?? 'Total'}
            centerValue={formatMetricValue(totalOverviewValue, metric, true)}
            formatValue={(v) => formatMetricValue(v, metric)}
          />
        )}

        {chartType === 'treemap' && (
          <TreemapSvg
            items={aggregated.items.map((i) => ({
              key: i.key,
              label: i.label,
              value: i.value,
              secondary: `${i.rowCount} items`,
            }))}
            height={340}
            formatValue={(v) => formatMetricValue(v, metric)}
          />
        )}

        {chartType === 'heatmap' && (
          <HeatmapMatrixSvg
            rows={aggregated.items.map((i) => ({ key: i.key, label: i.label }))}
            cols={aggregated.seriesNames.map((s) => ({ key: s, label: s }))}
            cells={aggregated.items.flatMap((i) =>
              i.segments.map((seg) => ({
                rowKey: i.key,
                colKey: seg.series,
                value: seg.value,
              }))
            )}
            height={Math.max(260, aggregated.items.length * 34)}
            formatValue={(v) => formatMetricValue(v, metric, true)}
            tone="teal"
          />
        )}

        {/* Legend for multi-series */}
        {effectiveBreakdown !== 'none' &&
          chartType !== 'donut' &&
          chartType !== 'treemap' &&
          chartType !== 'heatmap' &&
          aggregated.seriesNames.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              {aggregated.seriesNames.map((sName, idx) => (
                <div key={sName} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: getSeriesColor(sName, idx) }}
                  />
                  <span>{sName}</span>
                </div>
              ))}
            </div>
          )}
      </div>

      {/* Saved User Presets */}
      {savedPresets.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Saved Chart Views ({savedPresets.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedPresets.map((preset) => (
              <div
                key={preset.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {preset.name}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {preset.chartType} · {preset.dimension} · {preset.metric}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSavedPresets((prev) => prev.filter((item) => item.id !== preset.id))
                  }
                  aria-label={`Delete preset ${preset.name}`}
                  className="ml-2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
