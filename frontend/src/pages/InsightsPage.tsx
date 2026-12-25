/**
 * Insights page: one /insights route with Products / Platforms tabs.
 * Each tab has a sortable stats table (top-3 margin rows highlighted, margin
 * drawn as an in-cell bar), a Revenue/Profit/Cost-togglable Monthly/Daily
 * line chart, and a shared filter bar. Tab + filters live in the URL query.
 * One-off products share a single row until the "One-offs" filter opens them.
 *
 * While new filters load, the previous result stays on screen so the chart can
 * morph into the next one; skeletons only show on the very first load. Query
 * results therefore carry the filters they were fetched for, and rendering
 * reads those rather than the current URL state.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getProductStats,
  getPlatformStats,
  getProductMonth,
  getProductDay,
  getPlatformMonth,
  getPlatformDay,
} from '../api/stats';
import { getCountries, getPlatforms } from '../api/meta';
import { getProducts } from '../api/products';
import { Badge, Skeleton, TableSkeleton, ErrorState } from '../components/ui';
import StatsFilters from '../components/stats/StatsFilters';
import StatsTable, { type StatsColumn } from '../components/stats/StatsTable';
import TimeSeriesChart, { type SeriesKey } from '../components/stats/TimeSeriesChart';
import {
  filterByProduct,
  parseInsights,
  rollUpOneOffs,
  serializeInsights,
  toTrendPoints,
  type InsightsState,
  type Tab,
} from '../components/stats/insightsState';

const productStatColumns: StatsColumn[] = [
  { key: 'units_sold', label: 'Units', format: 'number' },
  { key: 'product_total_revenue', label: 'Revenue', format: 'currency' },
  { key: 'product_total_cost', label: 'Cost', format: 'currency' },
  { key: 'product_total_profit', label: 'Profit', format: 'currency' },
  { key: 'product_profit_margin', label: 'Margin', format: 'margin' },
  { key: 'avg_product_revenue', label: 'Avg Revenue', format: 'currency' },
  { key: 'product_total_refunded', label: 'Refunded (CN¥)', format: 'cny' },
  { key: 'product_net_refund', label: 'Net Refund (CN¥)', format: 'cny' },
];

const platformColumns: StatsColumn[] = [
  { key: 'platform', label: 'Platform' },
  { key: 'units_sold', label: 'Units', format: 'number' },
  { key: 'platform_revenue', label: 'Revenue', format: 'currency' },
  { key: 'platform_fees', label: 'Fees', format: 'currency' },
  { key: 'platform_total_cost', label: 'Cost', format: 'currency' },
  { key: 'platform_profit', label: 'Profit', format: 'currency' },
  { key: 'platform_profit_margin', label: 'Margin', format: 'margin' },
  { key: 'avg_platform_revenue', label: 'Avg Revenue', format: 'currency' },
  { key: 'platform_refunded', label: 'Refunded (CN¥)', format: 'cny' },
  { key: 'platform_net_refund', label: 'Net Refund (CN¥)', format: 'cny' },
];

const SERIES_DEFS: { key: SeriesKey; name: string; color: string }[] = [
  { key: 'revenue', name: 'Revenue', color: '#f59e0b' },
  { key: 'profit', name: 'Profit', color: '#10b981' },
  { key: 'cost', name: 'Cost', color: '#6b7280' },
];

const CHART_LINES = SERIES_DEFS.map((s) => ({ dataKey: s.key, color: s.color, name: s.name }));

const pill = (active: boolean) =>
  `px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
    active ? 'bg-amber-500 text-white' : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
  }`;

export default function InsightsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = parseInsights(searchParams);
  const { tab, country, platform, product, granularity } = state;
  const countryParam = country || undefined;

  const revenueKey = tab === 'products' ? 'product_total_revenue' : 'platform_revenue';

  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' }>({ key: revenueKey, dir: 'desc' });
  const [sortTab, setSortTab] = useState<Tab>(tab);
  const [series, setSeries] = useState<SeriesKey[]>(['revenue', 'profit', 'cost']);
  if (sortTab !== tab) {
    setSortTab(tab);
    setSort({ key: revenueKey, dir: 'desc' });
  }

  const update = (patch: Partial<InsightsState>) => {
    setSearchParams(serializeInsights({ ...state, ...patch }), { replace: true });
  };

  const productColumns: StatsColumn[] = [
    {
      key: 'product_name',
      label: 'Product',
      render: (row) =>
        row.one_off_count == null ? (
          String(row.product_name)
        ) : (
          <button
            type="button"
            onClick={() => update({ product: 'one-offs' })}
            className="font-medium text-gray-900 hover:text-amber-700"
          >
            One-offs
            <Badge tone="gray" className="ml-2">{Number(row.one_off_count)} items</Badge>
          </button>
        ),
    },
    ...productStatColumns,
  ];
  const columns = tab === 'products' ? productColumns : platformColumns;

  const switchTab = (next: Tab) => {
    update({ tab: next, platform: '', product: null });
  };

  const onSort = (key: string) => {
    setSort((cur) =>
      cur.key === key
        ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: columns.find((c) => c.key === key)?.format ? 'desc' : 'asc' },
    );
  };

  const toggleSeries = (key: SeriesKey) => {
    setSeries((cur) => {
      if (cur.includes(key)) return cur.length === 1 ? cur : cur.filter((k) => k !== key);
      return [...cur, key];
    });
  };

  const { data: countries = [] } = useQuery({ queryKey: ['meta-countries'], queryFn: getCountries });
  const { data: platforms = [] } = useQuery({ queryKey: ['meta-platforms'], queryFn: getPlatforms });
  const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: getProducts });

  const statsQuery = useQuery({
    queryKey: ['insights-stats', tab, countryParam],
    queryFn: async () => ({
      tab,
      rows: await (tab === 'products' ? getProductStats(countryParam) : getPlatformStats(countryParam)),
    }),
    placeholderData: keepPreviousData,
  });

  const chartQuery = useQuery({
    queryKey: ['insights-time', tab, granularity, product, platform, countryParam],
    queryFn: async () => {
      let rows;
      if (tab === 'products') {
        const id = typeof product === 'number' ? product : undefined;
        rows = await (granularity === 'month' ? getProductMonth(id, countryParam) : getProductDay(id, countryParam));
        if (product === 'one-offs') rows = filterByProduct(rows, product);
      } else {
        const name = platform || undefined;
        rows = await (granularity === 'month' ? getPlatformMonth(name, countryParam) : getPlatformDay(name, countryParam));
      }
      return { tab, granularity, product, platform, points: toTrendPoints(rows, granularity) };
    },
    placeholderData: keepPreviousData,
  });

  const stats = statsQuery.data;
  const tableRows = useMemo(() => {
    if (!stats) return [];
    if (stats.tab === 'platforms') {
      return platform === '' ? stats.rows : stats.rows.filter((row) => row.platform === platform);
    }
    return product === null ? rollUpOneOffs(stats.rows) : filterByProduct(stats.rows, product);
  }, [stats, platform, product]);

  const chart = chartQuery.data;
  const subject = !chart
    ? ''
    : chart.tab === 'platforms'
      ? chart.platform || 'All Platforms'
      : chart.product === null
        ? 'All Products'
        : chart.product === 'one-offs'
          ? 'One-offs'
          : products.find((p) => p.productId === chart.product)?.productName ?? 'Product';

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Insights</h1>
        <StatsFilters
          country={country}
          onCountryChange={(c) => update({ country: c })}
          tab={tab}
          platform={platform}
          onPlatformChange={(p) => update({ platform: p })}
          product={product}
          onProductChange={(p) => update({ product: p })}
          platforms={platforms}
          countries={countries}
          products={products}
        />
      </div>

      <div role="tablist" aria-label="Insights sections" className="flex gap-2 mb-4">
        <button
          type="button"
          role="tab"
          id="tab-products"
          aria-controls="panel-products"
          aria-selected={tab === 'products'}
          onClick={() => switchTab('products')}
          className={pill(tab === 'products')}
        >
          Products
        </button>
        <button
          type="button"
          role="tab"
          id="tab-platforms"
          aria-controls="panel-platforms"
          aria-selected={tab === 'platforms'}
          onClick={() => switchTab('platforms')}
          className={pill(tab === 'platforms')}
        >
          Platforms
        </button>
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        <div className="mb-6">
          {statsQuery.isError ? (
            <ErrorState onRetry={() => statsQuery.refetch()} />
          ) : !stats ? (
            <TableSkeleton />
          ) : (
            <StatsTable
              data={tableRows}
              columns={stats.tab === 'products' ? productColumns : platformColumns}
              sortKey={sort.key}
              sortDir={sort.dir}
              onSort={onSort}
              highlightKey={stats.tab === 'products' ? 'product_profit_margin' : 'platform_profit_margin'}
            />
          )}
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={granularity === 'month'}
              onClick={() => update({ granularity: 'month' })}
              className={pill(granularity === 'month')}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={granularity === 'day'}
              onClick={() => update({ granularity: 'day' })}
              className={pill(granularity === 'day')}
            >
              Daily
            </button>
          </div>
          <div role="group" aria-label="Chart series" className="flex gap-2">
            {SERIES_DEFS.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={series.includes(s.key)}
                onClick={() => toggleSeries(s.key)}
                className={pill(series.includes(s.key))}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        {chartQuery.isError ? (
          <ErrorState onRetry={() => chartQuery.refetch()} />
        ) : !chart ? (
          <Skeleton className="h-[300px]" />
        ) : (
          <TimeSeriesChart
            data={chart.points}
            xKey="period"
            title={`${subject} — ${chart.granularity === 'month' ? 'Monthly' : 'Daily'} Trends`}
            granularity={chart.granularity}
            lines={CHART_LINES}
            series={series}
          />
        )}
      </div>
    </div>
  );
}
