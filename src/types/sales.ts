export type PaymentMethod = 'Credit Card' | 'Debit Card' | 'eWallet' | 'Cash' | string;

export type PriceTier = 'Under $80' | '$80–$100' | 'Over $100';

export type ApparelCategory = 'Tailored & Dress' | 'Casual & Linen' | 'Denim & Workwear' | 'Active & Shorts';

export interface SalesRow {
  id: string;
  orderNumber: string;
  product: string;
  price: number;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Aug 2025"
  weekStart: string; // YYYY-MM-DD (Monday)
  weekLabel: string; // e.g. "Aug 11"
  dayOfWeekIndex: number; // 0 = Mon .. 6 = Sun
  dayOfWeekLabel: string; // Mon..Sun
  paymentMethod: PaymentMethod;
  priceTier: PriceTier;
  category: ApparelCategory;
}

export interface OrderSummary {
  orderNumber: string;
  date: string;
  monthKey: string;
  monthLabel: string;
  dayOfWeekLabel: string;
  items: SalesRow[];
  itemCount: number;
  totalValue: number;
  paymentMethods: PaymentMethod[];
  isMultiItem: boolean;
  isSplitPayment: boolean;
}

export interface FilterState {
  startDate: string;
  endDate: string;
  paymentMethods: string[];
  products: string[];
  orderSize: 'all' | 'single' | 'multi';
  priceTier: 'all' | PriceTier;
  searchQuery: string;
}

export type ViewId =
  | 'overview'
  | 'trends'
  | 'products'
  | 'payments'
  | 'studio'
  | 'ledger';

export type ChartType =
  | 'bar'
  | 'grouped-bar'
  | 'stacked-bar'
  | 'line'
  | 'area'
  | 'donut'
  | 'scatter'
  | 'treemap'
  | 'heatmap';

export type DimensionKey =
  | 'date'
  | 'week'
  | 'month'
  | 'dayOfWeek'
  | 'product'
  | 'paymentMethod'
  | 'priceTier'
  | 'category';

export type MetricKey =
  | 'revenue'
  | 'items'
  | 'orders'
  | 'avgItemPrice'
  | 'avgOrderValue';

export interface SavedChartPreset {
  id: string;
  name: string;
  chartType: ChartType;
  dimension: DimensionKey;
  metric: MetricKey;
  breakdown: 'none' | 'paymentMethod' | 'priceTier' | 'month' | 'category';
  sortOrder: 'natural' | 'desc' | 'asc';
  createdAt: string;
}
