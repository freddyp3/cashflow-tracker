import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import ProductsPage from './ProductsPage';
import { expectNoA11yViolations } from '../test/axe';

vi.mock('../api/products', () => ({
  getProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}));
vi.mock('../api/currency', () => ({
  getRate: vi.fn().mockResolvedValue(0.2),
}));

vi.mock('../api/orders', () => ({ getOrders: vi.fn() }));

import { createProduct, deleteProduct, getProducts } from '../api/products';
import { getOrders } from '../api/orders';
import type { Order } from '../types';

const FIXTURE = [
  { productId: 1, productName: 'Penguin Shirt', productType: 'Shirts', cost: 100, stockQuantity: 5, kind: 'business' as const },
  { productId: 2, productName: 'Patch', productType: 'Accessories', cost: 10, stockQuantity: 1, kind: 'business' as const },
  { productId: 3, productName: 'My Old Hoodie', productType: 'Hoodies', cost: 0, stockQuantity: 0, kind: 'personal' as const },
  { productId: 4, productName: 'Dragon Polo', productType: 'Polos', cost: 60, stockQuantity: 1, kind: 'one_off' as const },
  { productId: 5, productName: 'Suede Jacket', productType: 'Jackets', cost: 200, stockQuantity: 1, kind: 'one_off' as const },
];

const order = (productId: number, over: Partial<Order>): Order => ({
  orderId: 1, platform: 'Grailed', shipping: 0, revenue: 130, platformFees: 0, refunded: 0, refundedUsed: 0, customerName: 'A',
  shippingLocation: 'TBD', latitude: null, longitude: null, disputed: false, draft: false,
  orderDate: '2025-09-02', deliveredDate: null, note: null,
  items: [{ productId, itemPaid: 12, itemSize: null, note: null }],
  ...over,
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProductsPage', () => {
  beforeEach(() => {
    vi.mocked(getProducts).mockResolvedValue(FIXTURE);
    vi.mocked(getOrders).mockResolvedValue([order(4, {}), order(5, { orderId: 2, draft: true })]);
  });

  it('renders heading and product rows', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Products' })).toBeInTheDocument();
    expect(await screen.findByText('Penguin Shirt')).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();
  });

  it('opens the New Product drawer and validates the name on submit', async () => {
    renderPage();
    await screen.findByText('Penguin Shirt');
    await userEvent.click(screen.getByRole('button', { name: '+ New Product' }));
    const dialog = await screen.findByRole('dialog');
    expect(screen.getByRole('heading', { name: 'New Product' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Product name is required')).toBeInTheDocument();
  });

  it('confirms before deleting a product', async () => {
    renderPage();
    await screen.findByText('Penguin Shirt');
    await userEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(screen.getByText('Delete this product?')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(vi.mocked(deleteProduct).mock.calls[0][0]).toBe(1));
  });

  it('shows the empty state when there are no products', async () => {
    vi.mocked(getProducts).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No products yet')).toBeInTheDocument();
  });

  it('hides personal products by default and shows them with a Personal badge after toggling', async () => {
    renderPage();
    await screen.findByText('Penguin Shirt');
    expect(screen.queryByText('My Old Hoodie')).not.toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Show personal'));
    expect(await screen.findByText('My Old Hoodie')).toBeInTheDocument();
    expect(screen.getByText('Personal')).toBeInTheDocument();
  });

  it('lists one-offs in their own tab with how they sold', async () => {
    const { container } = renderPage();
    await screen.findByText('Penguin Shirt');
    expect(screen.queryByText('Dragon Polo')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'One-offs' }));
    const sold = (await screen.findByText('Dragon Polo')).closest('tr')!;
    expect(within(sold).getByText('Sold')).toBeInTheDocument();
    expect(within(sold).getByText('CA$130.00')).toBeInTheDocument();
    // A draft order is not a sale yet.
    expect(within(screen.getByText('Suede Jacket').closest('tr')!).getByText('Unsold')).toBeInTheDocument();
    expect(screen.getByText('1 sold · 1 unsold · CA$130.00 in sales')).toBeInTheDocument();
    expect(screen.queryByText('Penguin Shirt')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('creates a one-off without asking for stock', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('tab', { name: 'One-offs' }));
    await screen.findByText('Dragon Polo');
    await userEvent.click(screen.getByRole('button', { name: '+ New One-off' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Stock')).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Product name'), 'Band Tee');
    await userEvent.type(within(dialog).getByLabelText('Cost (CN¥)'), '40');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(vi.mocked(createProduct).mock.calls[0][0]).toMatchObject({
      productName: 'Band Tee', kind: 'one_off', stockQuantity: 1,
    }));
  });

  it('has no axe violations', async () => {
    const { container } = renderPage();
    await screen.findByText('Penguin Shirt');
    await expectNoA11yViolations(container);
  });

  it('has no axe violations with the drawer open', async () => {
    renderPage();
    await screen.findByText('Penguin Shirt');
    await userEvent.click(screen.getByRole('button', { name: '+ New Product' }));
    await screen.findByRole('dialog');
    await expectNoA11yViolations(document.body);
  });
});
