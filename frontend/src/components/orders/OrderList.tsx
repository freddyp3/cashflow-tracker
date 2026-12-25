import { Fragment } from 'react';
import type { Order } from '../../types';
import { Badge, Button, Money, SortableHeader } from '../ui';
import { importMeta } from './importMeta';
import { isPersonalOrder } from './isPersonalOrder';
import type { SortDir, SortKey } from './useOrderTable';

/**
 * Orders data table: sortable columns, expandable item rows, Money formatting,
 * status badges, and per-row Edit/Delete actions.
 */

interface Props {
  orders: Order[];
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => void;
  expandedId: number | null;
  onToggleExpand: (id: number) => void;
}

interface Column {
  key: SortKey | null;
  label: string;
  align: 'left' | 'right' | 'center';
}

const COLUMNS: Column[] = [
  { key: null, label: '', align: 'left' },
  { key: null, label: 'ID', align: 'left' },
  { key: 'platform', label: 'Platform', align: 'left' },
  { key: 'customerName', label: 'Customer', align: 'left' },
  { key: null, label: 'Location', align: 'left' },
  { key: 'revenue', label: 'Revenue', align: 'right' },
  { key: 'shipping', label: 'Shipping', align: 'right' },
  { key: null, label: 'Platform fees', align: 'right' },
  { key: 'refunded', label: 'Refunded (CN¥)', align: 'right' },
  { key: 'orderDate', label: 'Date', align: 'left' },
  { key: null, label: 'Items', align: 'center' },
  { key: null, label: 'Actions', align: 'right' },
];

const alignClass = { left: 'text-left', right: 'text-right', center: 'text-center' };

export default function OrderList({
  orders,
  sortKey,
  sortDir,
  onSort,
  onEdit,
  onDelete,
  expandedId,
  onToggleExpand,
}: Props) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50">
            {COLUMNS.map((col, i) =>
              col.key ? (
                <SortableHeader
                  key={i}
                  label={col.label}
                  active={col.key === sortKey}
                  dir={sortDir}
                  align={col.align}
                  onClick={() => onSort(col.key!)}
                />
              ) : (
                <th key={i} className={`px-2.5 py-3 font-medium text-gray-500 ${alignClass[col.align]}`}>
                  {col.label || <span className="sr-only">Items</span>}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const expanded = expandedId === o.orderId;
            const meta = importMeta(o);
            return (
              <Fragment key={o.orderId}>
                <tr className={`border-b border-gray-100 hover:bg-gray-50 ${o.draft ? 'opacity-60' : ''}`}>
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-label="Show items"
                      onClick={() => onToggleExpand(o.orderId)}
                      className="p-1 text-gray-400 hover:text-gray-700"
                    >
                      <span aria-hidden className="inline-block transition-transform">{expanded ? '▾' : '▸'}</span>
                    </button>
                  </td>
                  <td className="px-2.5 py-3 text-gray-500">
                    {o.orderId}
                    {o.draft && <Badge tone="amber" className="ml-2">DRAFT</Badge>}
                    {o.disputed && <Badge tone="red" className="ml-2">DISPUTED</Badge>}
                    {isPersonalOrder(o) && <Badge tone="gray" className="ml-2">Personal</Badge>}
                    {meta.imported && (
                      <span title={`Imported from ${meta.ref}`}>
                        <Badge tone="gray" className="ml-2">IMPORTED</Badge>
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-3 font-medium text-gray-900">{o.platform}</td>
                  <td className="px-2.5 py-3 text-gray-600">{o.customerName}</td>
                  <td className="px-2.5 py-3 text-gray-600 text-xs">{o.shippingLocation}</td>
                  <td className="px-2.5 py-3 text-right text-gray-900"><Money amount={o.revenue} /></td>
                  <td className="px-2.5 py-3 text-right text-gray-600">
                    {o.shipping === -1 ? '—' : <Money amount={o.shipping} />}
                  </td>
                  <td className="px-2.5 py-3 text-right text-gray-600"><Money amount={o.platformFees} /></td>
                  <td className="px-2.5 py-3 text-right text-gray-600"><Money amount={o.refunded} currency="CNY" /></td>
                  <td className="px-2.5 py-3 text-gray-600 whitespace-nowrap">{o.orderDate || '—'}</td>
                  <td className="px-2.5 py-3 text-center text-gray-500">{o.items.length}</td>
                  <td className="px-2.5 py-3 text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => onEdit(o)} className="mr-3 text-amber-600 hover:text-amber-700">
                      Edit
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => onDelete(o)}>
                      Delete
                    </Button>
                  </td>
                </tr>
                {expanded && (
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <td />
                    <td colSpan={11} className="px-2.5 py-3">
                      {meta.warnings.length > 0 && (
                        <div role="note" className="mb-2 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                          <p className="font-semibold">Needs review</p>
                          <ul className="list-disc pl-4">
                            {meta.warnings.map((w) => <li key={w}>{w}</li>)}
                          </ul>
                        </div>
                      )}
                      {o.items.length === 0 ? (
                        <p className="text-sm text-gray-400">No items</p>
                      ) : (
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-left text-gray-500">
                              <th className="py-1 pr-4 font-medium">Product</th>
                              <th className="py-1 pr-4 font-medium">Size</th>
                              <th className="py-1 pr-4 font-medium text-right">Paid</th>
                              <th className="py-1 font-medium">Note</th>
                            </tr>
                          </thead>
                          <tbody>
                            {o.items.map((item) => (
                              <tr key={item.orderItemId ?? `${item.productId}-${item.itemSize}`} className="text-gray-600">
                                <td className="py-1 pr-4">{item.productName ?? `#${item.productId}`}</td>
                                <td className="py-1 pr-4">{item.itemSize ?? '—'}</td>
                                <td className="py-1 pr-4 text-right"><Money amount={item.itemPaid} /></td>
                                <td className="py-1">{item.note ?? '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
