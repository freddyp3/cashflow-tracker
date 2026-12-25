/**
 * Product management page with full CRUD.
 * The Catalog tab lists restocked products with CN¥→CA$ cost equivalents and
 * low-stock badges; the One-offs tab lists single items and how they sold.
 * Create/edit happens in a Drawer; delete is confirmed via ConfirmDialog.
 * Uses React Query for data fetching and cache invalidation on mutations.
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProducts, createProduct, updateProduct, deleteProduct } from '../api/products';
import { getOrders } from '../api/orders';
import { getRate } from '../api/currency';
import type { Product } from '../types';
import { Button, ConfirmDialog, Drawer, EmptyState, ErrorState, TableSkeleton } from '../components/ui';
import ProductList from '../components/products/ProductList';
import OneOffList from '../components/products/OneOffList';
import ProductForm from '../components/products/ProductForm';

type ProductsTab = 'catalog' | 'one-offs';

const TABS: { id: ProductsTab; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'one-offs', label: 'One-offs' },
];

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Product | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [showPersonal, setShowPersonal] = useState(false);
  const [tab, setTab] = useState<ProductsTab>('catalog');

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: getProducts,
  });

  const ordersQuery = useQuery({
    queryKey: ['orders'],
    queryFn: () => getOrders(),
    enabled: tab === 'one-offs',
  });

  const { data: cnyRate } = useQuery({
    queryKey: ['rate', 'CNY'],
    queryFn: () => getRate('CNY'),
    staleTime: 60 * 60 * 1000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['products'] });

  const createMutation = useMutation({
    mutationFn: createProduct,
    onSuccess: () => {
      invalidate();
      closeDrawer();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Omit<Product, 'productId'> }) =>
      updateProduct(id, data),
    onSuccess: () => {
      invalidate();
      closeDrawer();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      invalidate();
      setDeleting(null);
    },
  });

  function closeDrawer() {
    setDrawerOpen(false);
    setEditing(null);
  }

  function handleSubmit(data: Omit<Product, 'productId'>) {
    if (editing) {
      updateMutation.mutate({ id: editing.productId, data });
    } else {
      createMutation.mutate(data);
    }
  }

  const allProducts = productsQuery.data ?? [];
  const oneOffs = allProducts.filter((p) => p.kind === 'one_off');
  const catalog = allProducts.filter((p) => p.kind !== 'one_off' && (showPersonal || p.kind !== 'personal'));
  const showingOneOffs = tab === 'one-offs';
  const products = showingOneOffs ? oneOffs : catalog;
  const isLoading = productsQuery.isLoading || (showingOneOffs && ordersQuery.isLoading);
  const isError = productsQuery.isError || (showingOneOffs && ordersQuery.isError);
  const newButton = (
    <Button onClick={() => { setEditing(null); setDrawerOpen(true); }}>
      {showingOneOffs ? '+ New One-off' : '+ New Product'}
    </Button>
  );
  const saveMutation = editing ? updateMutation : createMutation;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Products</h1>
        <div className="flex items-center gap-4">
          {!showingOneOffs && (
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={showPersonal}
                onChange={(e) => setShowPersonal(e.target.checked)}
              />
              Show personal
            </label>
          )}
          {newButton}
        </div>
      </div>

      <div role="tablist" aria-label="Product groups" className="flex gap-2 mb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-controls="products-panel"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-amber-500 text-white'
                : 'bg-white text-gray-600 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="products-panel" aria-labelledby={`tab-${tab}`}>
        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : isError ? (
          <ErrorState
            onRetry={() => {
              void productsQuery.refetch();
              if (showingOneOffs) void ordersQuery.refetch();
            }}
          />
        ) : products.length === 0 ? (
          <EmptyState title={showingOneOffs ? 'No one-offs yet' : 'No products yet'} action={newButton} />
        ) : showingOneOffs ? (
          <OneOffList
            products={products}
            orders={ordersQuery.data ?? []}
            cnyRate={cnyRate}
            onEdit={(p) => { setEditing(p); setDrawerOpen(true); }}
            onDelete={setDeleting}
          />
        ) : (
          <ProductList
            products={products}
            cnyRate={cnyRate}
            onEdit={(p) => { setEditing(p); setDrawerOpen(true); }}
            onDelete={setDeleting}
          />
        )}
      </div>

      <Drawer
        open={drawerOpen}
        title={editing ? 'Edit Product' : showingOneOffs ? 'New One-off' : 'New Product'}
        onClose={closeDrawer}
        footer={
          <div className="flex justify-end gap-3">
            {saveMutation.isError && (
              <p role="alert" className="mr-auto text-sm text-red-600">Something went wrong.</p>
            )}
            <Button variant="secondary" onClick={closeDrawer}>Cancel</Button>
            <Button type="submit" form="product-form" disabled={saveMutation.isPending}>
              {editing ? 'Update' : 'Create'}
            </Button>
          </div>
        }
      >
        <ProductForm
          key={editing?.productId ?? `new-${tab}`}
          product={editing}
          cnyRate={cnyRate}
          defaultKind={showingOneOffs ? 'one_off' : 'business'}
          onSubmit={handleSubmit}
        />
      </Drawer>

      <ConfirmDialog
        open={deleting != null}
        title="Delete this product?"
        description={deleting?.productName}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.productId)}
      />
    </div>
  );
}
