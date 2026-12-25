import {
  DEFAULT_INSIGHTS,
  filterByProduct,
  parseInsights,
  rollUpOneOffs,
  serializeInsights,
  sumByPeriod,
  toTrendPoints,
} from './insightsState';

describe('parseInsights', () => {
  it('returns defaults for an empty query', () => {
    expect(parseInsights(new URLSearchParams())).toEqual(DEFAULT_INSIGHTS);
  });

  it('falls back to defaults on invalid tab/granularity/product', () => {
    const s = parseInsights(new URLSearchParams('tab=nonsense&granularity=hour&product=abc'));
    expect(s.tab).toBe('products');
    expect(s.granularity).toBe('month');
    expect(s.product).toBeNull();
  });

  it('parses a full query', () => {
    const s = parseInsights(new URLSearchParams('tab=platforms&country=Canada&platform=Grailed&product=3&granularity=day'));
    expect(s).toEqual({ tab: 'platforms', country: 'Canada', platform: 'Grailed', product: 3, granularity: 'day' });
  });

  it('rejects non-positive products', () => {
    expect(parseInsights(new URLSearchParams('product=0')).product).toBeNull();
    expect(parseInsights(new URLSearchParams('product=-2')).product).toBeNull();
    expect(parseInsights(new URLSearchParams('product=1.5')).product).toBeNull();
  });
});

describe('serializeInsights', () => {
  it('omits defaults', () => {
    expect(serializeInsights(DEFAULT_INSIGHTS).toString()).toBe('');
    expect(serializeInsights({ ...DEFAULT_INSIGHTS, tab: 'platforms' }).toString()).toBe('tab=platforms');
  });

  it('serialises in key order', () => {
    const s = serializeInsights({
      tab: 'platforms',
      country: 'Canada',
      platform: 'Grailed',
      product: 3,
      granularity: 'day',
    });
    expect(s.toString()).toBe('tab=platforms&country=Canada&platform=Grailed&product=3&granularity=day');
  });

  it('round-trips the one-offs filter', () => {
    const s = { ...DEFAULT_INSIGHTS, product: 'one-offs' as const };
    expect(serializeInsights(s).toString()).toBe('product=one-offs');
    expect(parseInsights(serializeInsights(s))).toEqual(s);
  });

  it('round-trips', () => {
    const s = { tab: 'platforms' as const, country: 'Canada', platform: 'eBay', product: 7, granularity: 'day' as const };
    expect(parseInsights(serializeInsights(s))).toEqual(s);
  });
});

describe('sumByPeriod', () => {
  it('sums two products in the same months into one sorted row per period', () => {
    const rows = [
      { month: '2025-08-01', month_revenue: 100, month_profit: 40, month_cost: 60 },
      { month: '2025-07-01', month_revenue: 10, month_profit: 4, month_cost: 6 },
      { month: '2025-08-01', month_revenue: 50, month_profit: 20, month_cost: 30 },
      { month: '2025-07-01', month_revenue: 30, month_profit: 12, month_cost: 18 },
    ];
    expect(sumByPeriod(rows, 'month', ['month_revenue', 'month_profit', 'month_cost'])).toEqual([
      { month: '2025-07-01', month_revenue: 40, month_profit: 16, month_cost: 24 },
      { month: '2025-08-01', month_revenue: 150, month_profit: 60, month_cost: 90 },
    ]);
  });

  it('drops rows with a null period and treats missing values as 0', () => {
    const rows = [
      { month: null, month_revenue: 5 },
      { month: '2025-08-01' },
      { month: '2025-08-01', month_revenue: 7 },
    ];
    expect(sumByPeriod(rows, 'month', ['month_revenue'])).toEqual([
      { month: '2025-08-01', month_revenue: 7 },
    ]);
  });
});

describe('toTrendPoints', () => {
  it('uses the same keys for monthly and daily rows', () => {
    const point = { revenue: 10, profit: 4, cost: 6 };
    expect(toTrendPoints([{ month: '2025-09-01', month_revenue: 10, month_profit: 4, month_cost: 6 }], 'month'))
      .toEqual([{ period: '2025-09-01', ...point }]);
    expect(toTrendPoints([{ day: '2025-09-02', day_revenue: 10, day_profit: 4, day_cost: 6 }], 'day'))
      .toEqual([{ period: '2025-09-02', ...point }]);
  });
});

describe('one-off grouping', () => {
  const row = (id: number, kind: string, revenue: number, profit: number) => ({
    product_id: id, product_name: `P${id}`, kind, units_sold: 1,
    product_total_revenue: revenue, product_total_profit: profit, product_total_cost: revenue - profit,
    product_total_refunded: 0, product_net_refund: 0,
  });
  const rows = [row(1, 'business', 100, 50), row(2, 'one_off', 80, 20), row(3, 'one_off', 120, 80)];

  it('rolls one-offs into one row with recomputed averages', () => {
    const rolled = rollUpOneOffs(rows);
    expect(rolled).toHaveLength(2);
    expect(rolled[0]).toBe(rows[0]);
    expect(rolled[1]).toMatchObject({
      product_name: 'One-offs', one_off_count: 2, units_sold: 2,
      product_total_revenue: 200, product_total_profit: 100, product_total_cost: 100,
      product_profit_margin: 0.5, avg_product_revenue: 100,
    });
  });

  it('leaves rows alone when there are no one-offs', () => {
    expect(rollUpOneOffs([rows[0]])).toEqual([rows[0]]);
  });

  it('filters by product, by all one-offs, or not at all', () => {
    expect(filterByProduct(rows, 3)).toEqual([rows[2]]);
    expect(filterByProduct(rows, 'one-offs')).toEqual([rows[1], rows[2]]);
    expect(filterByProduct(rows, null)).toBe(rows);
  });
});
