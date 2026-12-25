import type { Order } from '../../types';

export interface Sale {
  /** The item's share of the order's revenue, in CAD (split equally, as the stats views do). */
  price: number;
  platform: string;
  date: string | null;
}

/** Sale per product id. Draft and disputed orders don't count as sold, matching the stats. */
export function findSales(orders: Order[]): Map<number, Sale> {
  const sales = new Map<number, Sale>();
  for (const o of orders) {
    if (o.draft || o.disputed) continue;
    for (const item of o.items) {
      sales.set(item.productId, {
        price: o.revenue / o.items.length,
        platform: o.platform,
        date: o.orderDate,
      });
    }
  }
  return sales;
}
