/**
 * Shared filter bar for the Insights page: Country select plus a tab-specific
 * select (Product on the Products tab, Platform on the Platforms tab).
 * Options are passed in by the page (which owns the meta queries).
 */
import type { Product } from '../../types';
import type { ProductFilter, Tab } from './insightsState';
import { inlineInputClass } from '../ui';

interface Props {
  country: string;
  onCountryChange: (val: string) => void;
  tab: Tab;
  platform: string;
  onPlatformChange: (val: string) => void;
  product: ProductFilter;
  onProductChange: (val: ProductFilter) => void;
  platforms: string[];
  countries: string[];
  products: Product[];
}

export default function StatsFilters({
  country,
  onCountryChange,
  tab,
  platform,
  onPlatformChange,
  product,
  onProductChange,
  platforms,
  countries,
  products,
}: Props) {
  const oneOffs = products.filter((p) => p.kind === 'one_off');
  return (
    <div className="flex items-center gap-4">
      <div className="flex items-center gap-2">
        <label htmlFor="insights-country" className="text-sm font-medium text-gray-600">Country:</label>
        <select
          id="insights-country"
          value={country}
          onChange={(e) => onCountryChange(e.target.value)}
          className={inlineInputClass}
        >
          <option value="">All countries</option>
          {countries.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      {tab === 'products' ? (
        <div className="flex items-center gap-2">
          <label htmlFor="insights-product" className="text-sm font-medium text-gray-600">Product:</label>
          <select
            id="insights-product"
            value={product ?? ''}
            onChange={(e) => {
              const v = e.target.value;
              onProductChange(v === 'one-offs' ? v : v ? Number(v) : null);
            }}
            className={inlineInputClass}
          >
            <option value="">All products</option>
            {products.filter((p) => p.kind !== 'one_off').map((p) => (
              <option key={p.productId} value={p.productId}>{p.productName}</option>
            ))}
            {oneOffs.length > 0 && (
              <optgroup label="One-offs">
                <option value="one-offs">All one-offs</option>
                {oneOffs.map((p) => (
                  <option key={p.productId} value={p.productId}>{p.productName}</option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <label htmlFor="insights-platform" className="text-sm font-medium text-gray-600">Platform:</label>
          <select
            id="insights-platform"
            value={platform}
            onChange={(e) => onPlatformChange(e.target.value)}
            className={inlineInputClass}
          >
            <option value="">All platforms</option>
            {platforms.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
