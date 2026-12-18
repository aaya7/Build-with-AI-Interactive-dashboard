import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { FilterState } from '../types/sales';
import { formatCurrency } from '../utils/salesData';

interface FilterRibbonProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  allProducts: string[];
  allPaymentMethods: string[];
  minDate: string;
  maxDate: string;
  filteredCount: number;
  totalCount: number;
  filteredOrdersCount: number;
  filteredRevenue: number;
}

export const FilterRibbon: React.FC<FilterRibbonProps> = ({
  filters,
  onChange,
  onReset,
  allProducts,
  allPaymentMethods,
  minDate,
  maxDate,
  filteredCount,
  totalCount,
  filteredOrdersCount,
  filteredRevenue,
}) => {
  const hasActiveFilters =
    filters.startDate !== minDate ||
    filters.endDate !== maxDate ||
    filters.paymentMethods.length > 0 ||
    filters.products.length > 0 ||
    filters.orderSize !== 'all' ||
    filters.priceTier !== 'all' ||
    filters.searchQuery.trim().length > 0;

  const togglePayment = (method: string) => {
    const exists = filters.paymentMethods.includes(method);
    const next = exists
      ? filters.paymentMethods.filter((m) => m !== method)
      : [...filters.paymentMethods, method];
    onChange({ ...filters, paymentMethods: next });
  };

  const applyMonthPreset = (preset: 'all' | '2025-08' | '2025-09' | '2025-10') => {
    if (preset === 'all') {
      onChange({ ...filters, startDate: minDate, endDate: maxDate });
    } else if (preset === '2025-08') {
      onChange({ ...filters, startDate: minDate, endDate: '2025-08-31' });
    } else if (preset === '2025-09') {
      onChange({ ...filters, startDate: '2025-09-01', endDate: '2025-09-30' });
    } else {
      onChange({ ...filters, startDate: '2025-10-01', endDate: maxDate });
    }
  };

  const activePreset =
    filters.startDate === minDate && filters.endDate === maxDate
      ? 'all'
      : filters.startDate === minDate && filters.endDate === '2025-08-31'
      ? '2025-08'
      : filters.startDate === '2025-09-01' && filters.endDate === '2025-09-30'
      ? '2025-09'
      : filters.startDate === '2025-10-01' && filters.endDate === maxDate
      ? '2025-10'
      : null;

  return (
    <section
      aria-label="Dataset filters"
      className="border-b border-slate-200 bg-white px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => onChange({ ...filters, searchQuery: e.target.value })}
              placeholder="Search order or product..."
              aria-label="Search order or product"
              className="h-9 w-48 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
          </div>

          {/* Month quick filter */}
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {[
              { id: 'all', label: 'All Dates' },
              { id: '2025-08', label: 'Aug' },
              { id: '2025-09', label: 'Sep' },
              { id: '2025-10', label: 'Oct' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyMonthPreset(item.id as 'all' | '2025-08' | '2025-09' | '2025-10')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  activePreset === item.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Date bounds */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <input
              type="date"
              value={filters.startDate}
              min={minDate}
              max={filters.endDate || maxDate}
              onChange={(e) => onChange({ ...filters, startDate: e.target.value })}
              aria-label="Start date"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono text-[11px] text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />
            <span aria-hidden="true">–</span>
            <input
              type="date"
              value={filters.endDate}
              min={filters.startDate || minDate}
              max={maxDate}
              onChange={(e) => onChange({ ...filters, endDate: e.target.value })}
              aria-label="End date"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono text-[11px] text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>

          {/* Product filter */}
          <select
            value={filters.products.length === 1 ? filters.products[0] : ''}
            onChange={(e) =>
              onChange({
                ...filters,
                products: e.target.value ? [e.target.value] : [],
              })
            }
            aria-label="Filter by product"
            className="h-9 max-w-[205px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All Products ({allProducts.length})</option>
            {allProducts.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          {/* Order Size segmented control */}
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {[
              { id: 'all', label: 'All Orders' },
              { id: 'single', label: 'Single-Item' },
              { id: 'multi', label: 'Multi-Item' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...filters, orderSize: opt.id as FilterState['orderSize'] })}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  filters.orderSize === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live unboxed summary & reset */}
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {filteredCount} / {totalCount} items
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{filteredOrdersCount} orders</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
            {formatCurrency(filteredRevenue)}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Secondary row: Payment method filter buttons */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Payment:</span>
        <div className="flex flex-wrap items-center gap-1">
          {allPaymentMethods.map((method) => {
            const active = filters.paymentMethods.includes(method);
            return (
              <button
                key={method}
                type="button"
                onClick={() => togglePayment(method)}
                className={`whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {method}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
