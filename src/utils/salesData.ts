import {
  ApparelCategory,
  DimensionKey,
  FilterState,
  MetricKey,
  OrderSummary,
  PriceTier,
  SalesRow,
} from '../types/sales';

export const DEFAULT_CSV_URL = '/assets/aistudio/Sales_data_-_Sheet1_5e94d700.csv';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_LABELS_MON_FIRST = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CHART_PALETTE = [
  '#2563EB', // Cobalt Blue
  '#0D9488', // Deep Teal
  '#D97706', // Warm Amber
  '#E11D48', // Crimson Rose
  '#7C3AED', // Indigo Violet
  '#0284C7', // Cerulean
  '#059669', // Emerald
  '#EA580C', // Burnt Orange
  '#4F46E5', // Royal Indigo
  '#64748B', // Cool Slate
  '#BE185D', // Berry
  '#0F766E', // Pine
];

export const PAYMENT_COLOR_MAP: Record<string, string> = {
  'Credit Card': '#2563EB',
  'Debit Card': '#0D9488',
  eWallet: '#7C3AED',
  Cash: '#D97706',
};

export function getSeriesColor(label: string, index: number): string {
  if (PAYMENT_COLOR_MAP[label]) {
    return PAYMENT_COLOR_MAP[label];
  }
  return CHART_PALETTE[index % CHART_PALETTE.length];
}

export function classifyPriceTier(price: number): PriceTier {
  if (price < 80) return 'Under $80';
  if (price <= 100) return '$80–$100';
  return 'Over $100';
}

export function classifyProductCategory(product: string): ApparelCategory {
  const lower = product.toLowerCase();
  if (lower.includes('tailored') || lower.includes('wool') || lower.includes('seersucker')) {
    return 'Tailored & Dress';
  }
  if (lower.includes('denim') || lower.includes('canvas') || lower.includes('overalls')) {
    return 'Denim & Workwear';
  }
  if (lower.includes('joggers') || lower.includes('shorts')) {
    return 'Active & Shorts';
  }
  return 'Casual & Linen';
}

function parseDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
  utcDate: Date;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return { year: y, month: m, day: d, utcDate };
}

function formatMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function getMondayWeekStart(utcDate: Date): { weekStart: string; weekLabel: string } {
  const utcDay = utcDate.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const monOffset = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(utcDate.getTime() + monOffset * 86400000);
  const y = monday.getUTCFullYear();
  const m = monday.getUTCMonth() + 1;
  const d = monday.getUTCDate();
  const weekStart = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const weekLabel = `${MONTH_NAMES[m - 1]} ${d}`;
  return { weekStart, weekLabel };
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseSalesCsv(csvText: string): SalesRow[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file does not contain data rows.');
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxOrder = headers.findIndex((h) => h.includes('order'));
  const idxProduct = headers.findIndex((h) => h.includes('product'));
  const idxPrice = headers.findIndex((h) => h.includes('price'));
  const idxDate = headers.findIndex((h) => h.includes('date'));
  const idxPayment = headers.findIndex((h) => h.includes('payment'));

  if (idxOrder === -1 || idxProduct === -1 || idxPrice === -1 || idxDate === -1 || idxPayment === -1) {
    throw new Error('CSV header must include Order Number, Product, Price, Date, and Payment Method.');
  }

  const rows: SalesRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 5) continue;

    const orderNumber = cols[idxOrder];
    const product = cols[idxProduct];
    const rawPrice = cols[idxPrice].replace(/[^0-9.-]/g, '');
    const price = Number.parseFloat(rawPrice);
    const date = cols[idxDate];
    const paymentMethod = cols[idxPayment];

    if (!orderNumber || !product || Number.isNaN(price) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      continue;
    }

    const { year, month, utcDate } = parseDateParts(date);
    const utcDay = utcDate.getUTCDay(); // 0 = Sun
    const dayOfWeekIndex = utcDay === 0 ? 6 : utcDay - 1; // 0 = Mon .. 6 = Sun
    const { weekStart, weekLabel } = getMondayWeekStart(utcDate);

    rows.push({
      id: `${orderNumber}-${i}`,
      orderNumber,
      product,
      price,
      date,
      monthKey: `${year}-${String(month).padStart(2, '0')}`,
      monthLabel: formatMonthLabel(year, month),
      weekStart,
      weekLabel,
      dayOfWeekIndex,
      dayOfWeekLabel: DAY_LABELS_MON_FIRST[dayOfWeekIndex],
      paymentMethod,
      priceTier: classifyPriceTier(price),
      category: classifyProductCategory(product),
    });
  }

  return rows;
}

export function buildOrderSummaries(rows: SalesRow[]): OrderSummary[] {
  const map = new Map<string, SalesRow[]>();
  for (const row of rows) {
    const list = map.get(row.orderNumber);
    if (list) {
      list.push(row);
    } else {
      map.set(row.orderNumber, [row]);
    }
  }

  const orders: OrderSummary[] = [];
  for (const [orderNumber, items] of map.entries()) {
    const totalValue = items.reduce((sum, item) => sum + item.price, 0);
    const paymentMethods = Array.from(new Set(items.map((i) => i.paymentMethod)));
    const first = items[0];
    orders.push({
      orderNumber,
      date: first.date,
      monthKey: first.monthKey,
      monthLabel: first.monthLabel,
      dayOfWeekLabel: first.dayOfWeekLabel,
      items,
      itemCount: items.length,
      totalValue,
      paymentMethods,
      isMultiItem: items.length > 1,
      isSplitPayment: paymentMethods.length > 1,
    });
  }

  return orders.sort((a, b) => a.orderNumber.localeCompare(b.orderNumber));
}

export function filterSalesRows(
  rows: SalesRow[],
  allOrdersMap: Map<string, OrderSummary>,
  filters: FilterState
): SalesRow[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return rows.filter((row) => {
    if (filters.startDate && row.date < filters.startDate) return false;
    if (filters.endDate && row.date > filters.endDate) return false;
    if (filters.paymentMethods.length > 0 && !filters.paymentMethods.includes(row.paymentMethod)) {
      return false;
    }
    if (filters.products.length > 0 && !filters.products.includes(row.product)) {
      return false;
    }
    if (filters.priceTier !== 'all' && row.priceTier !== filters.priceTier) {
      return false;
    }
    if (filters.orderSize !== 'all') {
      const order = allOrdersMap.get(row.orderNumber);
      if (order) {
        if (filters.orderSize === 'multi' && !order.isMultiItem) return false;
        if (filters.orderSize === 'single' && order.isMultiItem) return false;
      }
    }
    if (query) {
      const matches =
        row.orderNumber.toLowerCase().includes(query) ||
        row.product.toLowerCase().includes(query) ||
        row.paymentMethod.toLowerCase().includes(query) ||
        row.date.includes(query);
      if (!matches) return false;
    }
    return true;
  });
}

export function formatCurrency(value: number, compact = false): string {
  if (compact) {
    if (Math.abs(value) >= 1000) {
      return `$${(value / 1000).toFixed(1)}k`;
    }
    return `$${Math.round(value)}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatShortDate(dateStr: string): string {
  const { month, day } = parseDateParts(dateStr);
  return `${MONTH_NAMES[month - 1]} ${day}`;
}

export function formatFullDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}

export function getDimensionInfo(row: SalesRow, dim: DimensionKey): { key: string; label: string; sortKey: string } {
  switch (dim) {
    case 'date':
      return { key: row.date, label: formatShortDate(row.date), sortKey: row.date };
    case 'week':
      return { key: row.weekStart, label: `Wk ${row.weekLabel}`, sortKey: row.weekStart };
    case 'month':
      return { key: row.monthKey, label: row.monthLabel, sortKey: row.monthKey };
    case 'dayOfWeek':
      return {
        key: String(row.dayOfWeekIndex),
        label: row.dayOfWeekLabel,
        sortKey: String(row.dayOfWeekIndex),
      };
    case 'product':
      return { key: row.product, label: row.product, sortKey: row.product };
    case 'paymentMethod':
      return { key: row.paymentMethod, label: row.paymentMethod, sortKey: row.paymentMethod };
    case 'priceTier': {
      const orderMap: Record<string, string> = { 'Under $80': '1', '$80–$100': '2', 'Over $100': '3' };
      return { key: row.priceTier, label: row.priceTier, sortKey: orderMap[row.priceTier] ?? '9' };
    }
    case 'category':
      return { key: row.category, label: row.category, sortKey: row.category };
  }
}

export function computeMetric(rows: SalesRow[], metric: MetricKey): number {
  if (rows.length === 0) return 0;
  const revenue = rows.reduce((sum, r) => sum + r.price, 0);
  const uniqueOrders = new Set(rows.map((r) => r.orderNumber)).size;
  switch (metric) {
    case 'revenue':
      return revenue;
    case 'items':
      return rows.length;
    case 'orders':
      return uniqueOrders;
    case 'avgItemPrice':
      return revenue / rows.length;
    case 'avgOrderValue':
      return uniqueOrders > 0 ? revenue / uniqueOrders : 0;
  }
}

export function formatMetricValue(value: number, metric: MetricKey, compact = false): string {
  if (metric === 'revenue' || metric === 'avgItemPrice' || metric === 'avgOrderValue') {
    return formatCurrency(value, compact);
  }
  return Math.round(value).toLocaleString('en-US');
}

export function exportRowsToCsv(rows: SalesRow[], filename = 'filtered-sales-data.csv'): void {
  const header = 'Order Number,Product,Price,Date,Payment Method';
  const lines = rows.map((r) => {
    const product = r.product.includes(',') ? `"${r.product}"` : r.product;
    return `${r.orderNumber},${product},$${r.price.toFixed(2)},${r.date},${r.paymentMethod}`;
  });
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
