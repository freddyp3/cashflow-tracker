import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ShippingGlobe from './ShippingGlobe';
import type { GlobeSummary } from './aggregate';
import type { Order } from '../../types';

vi.mock('react-globe.gl', () => ({
  default: vi.fn((props: Record<string, unknown>) => (
    <div
      data-testid="globe-canvas"
      data-points-count={Array.isArray(props.pointsData) ? props.pointsData.length : 0}
      data-arcs-count={Array.isArray(props.arcsData) ? props.arcsData.length : 0}
      data-pulses={Array.isArray(props.arcsData) ? props.arcsData.filter((a) => a.pulse).length : 0}
    />
  )),
}));

vi.mock('./webglSupport', () => ({
  default: vi.fn(() => true),
}));

vi.mock('./landRelief', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./landRelief')>()),
  loadLandRelief: vi.fn(),
}));

vi.mock('../../api/orders', () => ({
  getOrders: vi.fn(),
}));

import isWebGLAvailable from './webglSupport';
import { getOrders } from '../../api/orders';
import { loadLandRelief, type LandRelief } from './landRelief';

const emptyRelief: LandRelief = { width: 2, height: 2, pixels: new Uint8ClampedArray(16) };

const order = (over: Partial<Order>): Order => ({
  orderId: 1,
  platform: 'Grailed',
  shipping: 10,
  revenue: 100,
  platformFees: 0,
  refunded: 0,
  refundedUsed: 0,
  customerName: 'Test',
  shippingLocation: 'Toronto, ON, CAN',
  latitude: 43.65,
  longitude: -79.38,
  disputed: false,
  draft: false,
  orderDate: '2025-01-01',
  deliveredDate: null,
  note: null,
  items: [],
  ...over,
});

const fixtureOrders: Order[] = [
  order({ shippingLocation: 'Toronto, ON, CAN' }),
  order({ shippingLocation: 'Toronto, ON, CAN' }),
  order({ shippingLocation: 'Alliston, ON, CAN' }),
  order({ shippingLocation: 'New York, NY, USA', latitude: 40.71, longitude: -74 }),
  order({ shippingLocation: 'TBD', latitude: null, longitude: null }),
  order({ shippingLocation: 'Toronto, ON, CAN', disputed: true }),
  order({ shippingLocation: 'Paris, FRA', latitude: null, longitude: null }),
];

function renderGlobe(props: { onReady?: (s: GlobeSummary) => void; size?: number } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ShippingGlobe {...props} />
    </QueryClientProvider>,
  );
}

function mockMatchMedia(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }));
}

describe('ShippingGlobe', () => {
  beforeEach(() => {
    vi.mocked(loadLandRelief).mockReset();
    vi.mocked(getOrders).mockReset();
    vi.mocked(isWebGLAvailable).mockReturnValue(true);
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it('shows a skeleton while loading', () => {
    vi.mocked(loadLandRelief).mockReturnValue(new Promise(() => {}));
    vi.mocked(getOrders).mockReturnValue(new Promise(() => {}));
    renderGlobe();
    expect(screen.getByRole('status', { name: 'Loading globe' })).toBeInTheDocument();
  });

  it('shows an error state with Retry when fetch fails', async () => {
    vi.mocked(loadLandRelief).mockRejectedValue(new Error('Network error'));
    vi.mocked(getOrders).mockResolvedValue([]);
    renderGlobe();
    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('draws a rimmed dot per place, and a track and a pulse per destination', async () => {
    vi.mocked(loadLandRelief).mockResolvedValue(emptyRelief);
    vi.mocked(getOrders).mockResolvedValue(fixtureOrders);
    renderGlobe();
    await waitFor(() => {
      const globe = screen.getByTestId('globe-canvas');
      expect(globe.dataset.pointsCount).toBe('8');
      expect(globe.dataset.arcsCount).toBe('6');
      expect(globe.dataset.pulses).toBe('3');
    });
  });

  it('calls onReady with the aggregate summary', async () => {
    vi.mocked(loadLandRelief).mockResolvedValue(emptyRelief);
    vi.mocked(getOrders).mockResolvedValue(fixtureOrders);
    const onReady = vi.fn();
    renderGlobe({ onReady });
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith(
        expect.objectContaining({ countries: 2, cities: 3, orders: 4 }),
      );
    });
  });

  it('drops the moving pulses under prefers-reduced-motion', async () => {
    mockMatchMedia(true);
    vi.mocked(loadLandRelief).mockResolvedValue(emptyRelief);
    vi.mocked(getOrders).mockResolvedValue(fixtureOrders);
    renderGlobe();
    await waitFor(() => {
      const globe = screen.getByTestId('globe-canvas');
      expect(globe.dataset.arcsCount).toBe('3');
      expect(globe.dataset.pulses).toBe('0');
    });
  });

  it('shows the WebGL fallback copy when WebGL is unavailable', () => {
    vi.mocked(isWebGLAvailable).mockReturnValue(false);
    vi.mocked(loadLandRelief).mockReturnValue(new Promise(() => {}));
    vi.mocked(getOrders).mockReturnValue(new Promise(() => {}));
    renderGlobe();
    expect(screen.getByText(/The globe couldn't be displayed/)).toBeInTheDocument();
    expect(loadLandRelief).not.toHaveBeenCalled();
  });
});
