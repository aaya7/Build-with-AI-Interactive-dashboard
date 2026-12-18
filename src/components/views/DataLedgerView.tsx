import React, { useMemo, useState } from 'react';
import { ArrowDownUp, ChevronDown, ChevronRight, Download } from 'lucide-react';
import { OrderSummary, SalesRow } from '../../types/sales';
import { exportRowsToCsv, formatCurrency, formatFullDate } from '../../utils/salesData';

interface DataLedgerViewProps {
  rows: SalesRow[];
  orders: OrderSummary[];
}

type LedgerMode = 'items' | 'orders';
type SortField = 'orderNumber' | 'product' | 'price' | 'date' | 'paymentMethod';

export const DataLedgerView: React.FC<DataLedgerViewProps> = ({ rows, orders }) => {
  const [mode, setMode] = useState<LedgerMode>('items');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'price' ? 'desc' : 'asc');
    }
  };

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'price') cmp = a.price - b.price;
      else if (sortField === 'date') cmp = a.date.localeCompare(b.date) || a.orderNumber.localeCompare(b.orderNumber);
      else if (sortField === 'product') cmp = a.product.localeCompare(b.product);
      else if (sortField === 'paymentMethod') cmp = a.paymentMethod.localeCompare(b.paymentMethod);
      else cmp = a.orderNumber.localeCompare(b.orderNumber);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortField, sortDir]);

  const sortedOrders = useMemo(() => {
    const copy = [...orders];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'price') cmp = a.totalValue - b.totalValue;
      else if (sortField === 'date') cmp = a.date.localeCompare(b.date) || a.orderNumber.localeCompare(b.orderNumber);
      else if (sortField === 'paymentMethod') cmp = a.paymentMethods.join(',').localeCompare(b.paymentMethods.join(','));
      else cmp = a.orderNumber.localeCompare(b.orderNumber);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [orders, sortField, sortDir]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Transaction Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {rows.length} line items across {orders.length} unique orders · Total{' '}
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatCurrency(rows.reduce((s, r) => s + r.price, 0))}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('items')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'items'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Line Items ({rows.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('orders')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'orders'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Grouped Orders ({orders.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportRowsToCsv(sortedRows)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No records match your active filter criteria.
        </div>
      ) : mode === 'items' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th className="px-5 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('orderNumber')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Order Number
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('product')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Product
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Date
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('paymentMethod')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Payment Method
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-5 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Price
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {sortedRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {r.orderNumber}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                    {r.product}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">{r.category}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {r.date} <span className="text-slate-400">({r.dayOfWeekLabel})</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">{r.paymentMethod}</td>
                  <td className="px-5 py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatCurrency(r.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th className="w-8 px-4 py-3" />
                <th className="px-3 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('orderNumber')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Order Number
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Date
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 font-medium">Items</th>
                <th className="px-4 py-3 font-medium">Payment Method(s)</th>
                <th className="px-5 py-3 text-right font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                  >
                    Order Total
                    <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {sortedOrders.map((order) => {
                const isExpanded = expandedOrder === order.orderNumber;
                return (
                  <React.Fragment key={order.orderNumber}>
                    <tr
                      onClick={() =>
                        setExpandedOrder((prev) =>
                          prev === order.orderNumber ? null : order.orderNumber
                        )
                      }
                      className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                    >
                      <td className="px-4 py-2.5 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatFullDate(order.date)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200">
                        {order.itemCount === 1
                          ? order.items[0].product
                          : `${order.itemCount} items (${order.items.map((i) => i.product).join(' + ')})`}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                        {order.paymentMethods.join(' + ')}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatCurrency(order.totalValue)}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/60 dark:bg-slate-800/20">
                        <td colSpan={6} className="px-10 py-3">
                          <div className="space-y-1.5 text-xs">
                            {order.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between text-slate-700 dark:text-slate-300"
                              >
                                <span>
                                  {item.product}{' '}
                                  <span className="text-slate-400">· {item.paymentMethod}</span>
                                </span>
                                <span className="font-mono font-medium tabular-nums">
                                  {formatCurrency(item.price)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
