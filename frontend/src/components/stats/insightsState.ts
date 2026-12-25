/** URL query-string state for the Insights page. */
import type { Row } from '../../api/stats';

export type Tab = 'products' | 'platforms';
export type Granularity = 'month' | 'day';
/** A product id, every one-off product together, or null for all products. */
export type ProductFilter = number | 'one-offs' | null;

export interface InsightsState {
  tab: Tab;
  country: string;
  platform: string;
  product: ProductFilter;
  granularity: Granularity;
}

export const DEFAULT_INSIGHTS: InsightsState = {
  tab: 'products',
  country: '',
  platform: '',
  product: null,
  granularity: 'month',
};

/** Parses URLSearchParams; invalid/missing values fall back to defaults. */
export function parseInsights(search: URLSearchParams): InsightsState {
  const tab: Tab = search.get('tab') === 'platforms' ? 'platforms' : 'products';
  const country = search.get('country') ?? '';
  const platform = search.get('platform') ?? '';
  const rawProduct = search.get('product');
  const parsed = rawProduct === null ? NaN : Number(rawProduct);
  const product: ProductFilter =
    rawProduct === 'one-offs' ? rawProduct : Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  const granularity: Granularity = search.get('granularity') === 'day' ? 'day' : 'month';
  return { tab, country, platform, product, granularity };
}

/** Serialises state, omitting defaults; key order is fixed for stable URLs. */
export function serializeInsights(s: InsightsState): URLSearchParams {
  const params = new URLSearchParams();
  if (s.tab !== DEFAULT_INSIGHTS.tab) params.set('tab', s.tab);
  if (s.country !== '') params.set('country', s.country);
  if (s.platform !== '') params.set('platform', s.platform);
  if (s.product !== null) params.set('product', String(s.product));
  if (s.granularity !== DEFAULT_INSIGHTS.granularity) params.set('granularity', s.granularity);
  return params;
}

/**
 * Collapses per-entity time-series rows (one per product/platform per period)
 * into one row per period by summing each of `valueKeys`. Sorted ascending by
 * the period string; rows without a period are dropped.
 */
export function sumByPeriod(rows: Row[], xKey: string, valueKeys: string[]): Row[] {
  const byPeriod = new Map<string, Row>();
  for (const row of rows) {
    const period = row[xKey];
    if (period == null) continue;
    const key = String(period);
    let acc = byPeriod.get(key);
    if (!acc) {
      acc = { [xKey]: key };
      byPeriod.set(key, acc);
    }
    for (const k of valueKeys) {
      acc[k] = Number(acc[k] ?? 0) + Number(row[k] ?? 0);
    }
  }
  return [...byPeriod.values()].sort((a, b) => String(a[xKey]).localeCompare(String(b[xKey])));
}

/** One chart point; keys are the same for every tab and granularity. */
export interface TrendPoint extends Row {
  period: string;
  revenue: number;
  profit: number;
  cost: number;
}

/**
 * Stats rows as chart points, one per period. Constant keys let the chart keep
 * its lines mounted, and so morph them, when the tab or granularity changes.
 */
export function toTrendPoints(rows: Row[], granularity: Granularity): TrendPoint[] {
  const keys = ['revenue', 'profit', 'cost'].map((k) => `${granularity}_${k}`);
  return sumByPeriod(rows, granularity, keys).map((r) => ({
    period: String(r[granularity]),
    revenue: Number(r[keys[0]]),
    profit: Number(r[keys[1]]),
    cost: Number(r[keys[2]]),
  }));
}

const isOneOff = (row: Row) => row.kind === 'one_off';

/** Keeps the rows a product filter selects. */
export function filterByProduct(rows: Row[], product: ProductFilter): Row[] {
  if (product === null) return rows;
  if (product === 'one-offs') return rows.filter(isOneOff);
  return rows.filter((r) => Number(r.product_id) === product);
}

/**
 * Collapses one-off products into a single "One-offs" row (`one_off_count` set)
 * so a long tail of single sales doesn't bury the restocked products.
 */
export function rollUpOneOffs(rows: Row[]): Row[] {
  const oneOffs = rows.filter(isOneOff);
  if (oneOffs.length === 0) return rows;
  const sum = (key: string) => oneOffs.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const units = sum('units_sold');
  const revenue = sum('product_total_revenue');
  const profit = sum('product_total_profit');
  return [
    ...rows.filter((r) => !isOneOff(r)),
    {
      product_name: 'One-offs',
      kind: 'one_off',
      one_off_count: oneOffs.length,
      units_sold: units,
      product_total_revenue: revenue,
      product_total_cost: sum('product_total_cost'),
      product_total_profit: profit,
      product_profit_margin: revenue > 0 ? profit / revenue : null,
      avg_product_revenue: units > 0 ? revenue / units : null,
      product_total_refunded: sum('product_total_refunded'),
      product_net_refund: sum('product_net_refund'),
    },
  ];
}
