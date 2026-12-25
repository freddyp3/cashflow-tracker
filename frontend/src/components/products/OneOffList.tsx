/**
 * One-off products: single items flipped once. Shows whether each has sold and,
 * if so, for how much, where and when, in place of the catalog's stock column.
 */
import { Link } from 'react-router-dom';
import type { Order, Product } from '../../types';
import { Badge, Button, Money, formatMoney } from '../ui';
import { findSales } from './oneOffSales';

interface Props {
  products: Product[];
  orders: Order[];
  cnyRate: number | undefined;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

const TH = 'px-4 py-3 font-medium text-gray-500';

export default function OneOffList({ products, orders, cnyRate, onEdit, onDelete }: Props) {
  const sales = findSales(orders);
  const sold = products.filter((p) => sales.has(p.productId));
  const total = sold.reduce((sum, p) => sum + sales.get(p.productId)!.price, 0);
  // Unsold first (still to do), then most recent sale first.
  const rows = [...products].sort((a, b) => {
    const [sa, sb] = [sales.get(a.productId), sales.get(b.productId)];
    if (!sa || !sb) return (sa ? 1 : 0) - (sb ? 1 : 0) || b.productId - a.productId;
    return (sb.date ?? '').localeCompare(sa.date ?? '');
  });

  return (
    <>
      <p className="mb-3 text-sm text-gray-500">
        {sold.length} sold · {products.length - sold.length} unsold · {formatMoney(total)} in sales
      </p>
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className={`text-left ${TH}`}>Item</th>
              <th className={`text-left ${TH}`}>Type</th>
              <th className={`text-right ${TH}`}>Cost (CN¥)</th>
              <th className={`text-left ${TH}`}>Status</th>
              <th className={`text-right ${TH}`}>Sold for</th>
              <th className={`text-left ${TH}`}>Where</th>
              <th className={`text-left ${TH}`}>Date</th>
              <th className={`text-right ${TH}`}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const sale = sales.get(p.productId);
              return (
                <tr key={p.productId} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link
                      to={`/insights?tab=products&product=${p.productId}`}
                      className="font-medium text-gray-900 hover:text-amber-700"
                    >
                      {p.productName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{p.productType || '—'}</td>
                  <td className="px-4 py-3 text-right text-gray-900 whitespace-nowrap">
                    <Money amount={p.cost} currency="CNY" />
                    {cnyRate !== undefined && (
                      <span className="ml-2 text-xs text-gray-400">≈ {formatMoney(p.cost * cnyRate)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {sale ? <Badge tone="green">Sold</Badge> : <Badge tone="amber">Unsold</Badge>}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-900">
                    {sale ? <Money amount={sale.price} /> : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{sale?.platform ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{sale?.date ?? '—'}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <Button variant="ghost" size="sm" onClick={() => onEdit(p)}>
                      Edit
                    </Button>
                    <Button variant="danger" size="sm" className="ml-2" onClick={() => onDelete(p)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
