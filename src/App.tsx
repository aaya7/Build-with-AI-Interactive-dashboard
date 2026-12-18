import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  CreditCard,
  Download,
  Menu,
  Moon,
  Package,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import { FilterRibbon } from './components/FilterRibbon';
import { ChartStudioView } from './components/views/ChartStudioView';
import { DataLedgerView } from './components/views/DataLedgerView';
import { OverviewView } from './components/views/OverviewView';
import { PaymentsView } from './components/views/PaymentsView';
import { ProductsView } from './components/views/ProductsView';
import { TrendsView } from './components/views/TrendsView';
import { FilterState, OrderSummary, SalesRow, ViewId } from './types/sales';
import {
  buildOrderSummaries,
  DEFAULT_CSV_URL,
  exportRowsToCsv,
  filterSalesRows,
  formatFullDate,
  parseSalesCsv,
} from './utils/salesData';

const NAV_ITEMS: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'trends', label: 'Time & Trends', icon: CalendarRange },
  { id: 'products', label: 'Products & Pricing', icon: Package },
  { id: 'payments', label: 'Payments & Orders', icon: CreditCard },
  { id: 'studio', label: 'Chart Studio', icon: SlidersHorizontal },
  { id: 'ledger', label: 'Data Ledger', icon: Table2 },
];

export default function App() {
  const [rawRows, setRawRows] = useState<SalesRow[]>([]);
  const [datasetLabel, setDatasetLabel] = useState<string>('Sales_data_-_Sheet1.csv');
  const [isCustomDataset, setIsCustomDataset] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ledger_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ledger_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const loadDefaultDataset = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(DEFAULT_CSV_URL);
      if (!res.ok) {
        throw new Error(`Unable to load sales dataset (${res.status}).`);
      }
      const text = await res.text();
      const parsed = parseSalesCsv(text);
      setRawRows(parsed);
      setDatasetLabel('Sales_data_-_Sheet1.csv');
      setIsCustomDataset(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse sales dataset.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDefaultDataset();
  }, []);

  const dataBounds = useMemo(() => {
    if (rawRows.length === 0) {
      return {
        minDate: '',
        maxDate: '',
        products: [] as string[],
        paymentMethods: [] as string[],
      };
    }
    let minDate = rawRows[0].date;
    let maxDate = rawRows[0].date;
    const prodSet = new Set<string>();
    const paySet = new Set<string>();

    for (const r of rawRows) {
      if (r.date < minDate) minDate = r.date;
      if (r.date > maxDate) maxDate = r.date;
      prodSet.add(r.product);
      paySet.add(r.paymentMethod);
    }

    return {
      minDate,
      maxDate,
      products: Array.from(prodSet).sort(),
      paymentMethods: Array.from(paySet).sort(),
    };
  }, [rawRows]);

  const [filters, setFilters] = useState<FilterState>({
    startDate: '',
    endDate: '',
    paymentMethods: [],
    products: [],
    orderSize: 'all',
    priceTier: 'all',
    searchQuery: '',
  });

  // Sync date bounds whenever dataset changes
  useEffect(() => {
    if (dataBounds.minDate && dataBounds.maxDate) {
      setFilters({
        startDate: dataBounds.minDate,
        endDate: dataBounds.maxDate,
        paymentMethods: [],
        products: [],
        orderSize: 'all',
        priceTier: 'all',
        searchQuery: '',
      });
    }
  }, [dataBounds.minDate, dataBounds.maxDate]);

  const allOrdersMap = useMemo(() => {
    const orders = buildOrderSummaries(rawRows);
    const map = new Map<string, OrderSummary>();
    for (const o of orders) {
      map.set(o.orderNumber, o);
    }
    return map;
  }, [rawRows]);

  const filteredRows = useMemo(
    () => filterSalesRows(rawRows, allOrdersMap, filters),
    [rawRows, allOrdersMap, filters]
  );

  const filteredOrders = useMemo(
    () => buildOrderSummaries(filteredRows),
    [filteredRows]
  );

  const filteredRevenue = useMemo(
    () => filteredRows.reduce((s, r) => s + r.price, 0),
    [filteredRows]
  );

  const handleResetFilters = () => {
    setFilters({
      startDate: dataBounds.minDate,
      endDate: dataBounds.maxDate,
      paymentMethods: [],
      products: [],
      orderSize: 'all',
      priceTier: 'all',
      searchQuery: '',
    });
  };

  const handleUploadCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseSalesCsv(text);
      if (parsed.length === 0) {
        throw new Error('No valid sales rows found in uploaded CSV.');
      }
      setRawRows(parsed);
      setDatasetLabel(file.name);
      setIsCustomDataset(true);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse uploaded CSV.');
    } finally {
      e.target.value = '';
    }
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center border-b border-slate-200 px-6 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Ledger Explorer
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Dataset Summary & Theme Control */}
        <div className="border-t border-slate-200 p-4 space-y-3 dark:border-slate-800">
          <div className="space-y-1 text-xs">
            <div className="font-medium text-slate-700 dark:text-slate-200 truncate" title={datasetLabel}>
              {datasetLabel}
            </div>
            {dataBounds.minDate && (
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {formatFullDate(dataBounds.minDate)} – {formatFullDate(dataBounds.maxDate)}
              </div>
            )}
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {rawRows.length} rows · {allOrdersMap.size} orders
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleUploadCsv}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Load CSV
            </button>
            {isCustomDataset && (
              <button
                type="button"
                onClick={() => void loadDefaultDataset()}
                title="Restore original dataset"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Ledger Explorer
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4 flex items-center justify-between dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">Appearance</span>
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {isDark ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: 3 clean single-line zones */}
        <header className="flex h-16 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
              Sales Analytics / {activeNavMeta.label}
            </h1>
          </div>

          <nav
            aria-label="Quick lens switch"
            className="hidden xl:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            {NAV_ITEMS.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-slate-100 ${
                  activeView === item.id
                    ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8 dark:text-slate-100'
                    : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => exportRowsToCsv(filteredRows)}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </header>

        {/* Global Interactive Filter Ribbon */}
        {!loading && rawRows.length > 0 && (
          <FilterRibbon
            filters={filters}
            onChange={setFilters}
            onReset={handleResetFilters}
            allProducts={dataBounds.products}
            allPaymentMethods={dataBounds.paymentMethods}
            minDate={dataBounds.minDate}
            maxDate={dataBounds.maxDate}
            filteredCount={filteredRows.length}
            totalCount={rawRows.length}
            filteredOrdersCount={filteredOrders.length}
            filteredRevenue={filteredRevenue}
          />
        )}

        {/* Viewport Body */}
        <main className="flex-1 p-6">
          <div className="mx-auto max-w-[1360px]">
            {loading ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                    />
                  ))}
                </div>
                <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
              </div>
            ) : error ? (
              <div className="rounded-xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/60 dark:bg-slate-900">
                <p className="text-sm font-medium text-rose-700 dark:text-rose-400">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadDefaultDataset()}
                  className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  Retry Loading Dataset
                </button>
              </div>
            ) : (
              <>
                {activeView === 'overview' && (
                  <OverviewView
                    rows={filteredRows}
                    orders={filteredOrders}
                    filters={filters}
                    onUpdateFilters={setFilters}
                    onNavigateTab={(tab) => setActiveView(tab)}
                  />
                )}
                {activeView === 'trends' && <TrendsView rows={filteredRows} />}
                {activeView === 'products' && (
                  <ProductsView
                    rows={filteredRows}
                    orders={filteredOrders}
                    filters={filters}
                    onUpdateFilters={setFilters}
                  />
                )}
                {activeView === 'payments' && (
                  <PaymentsView
                    rows={filteredRows}
                    orders={filteredOrders}
                    filters={filters}
                    onUpdateFilters={setFilters}
                  />
                )}
                {activeView === 'studio' && <ChartStudioView rows={filteredRows} />}
                {activeView === 'ledger' && (
                  <DataLedgerView rows={filteredRows} orders={filteredOrders} />
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
