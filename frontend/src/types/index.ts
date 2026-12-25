/**
 * 'business' = resale stock; 'one_off' = a single item flipped once (counted in
 * stats); 'personal' = the user's own items (excluded from stats).
 */
export type ProductKind = 'business' | 'personal' | 'one_off';

/** A product in the catalog. Costs are stored in CNY (Chinese Yuan). */
export interface Product {
  productId: number;
  /** Unique display name (e.g. "National Geographic Penguin Shirt"). */
  productName: string;
  /** Category grouping (e.g. "Shirts", "Accessories"). */
  productType: string | null;
  /** Supplier cost in CNY. */
  cost: number;
  /** Current inventory count. */
  stockQuantity: number;
  /** Personal products are hidden by default and excluded from stats. */
  kind: ProductKind;
}

/** A line item within an order, linking to a product. */
export interface OrderItem {
  orderItemId?: number;
  productId: number;
  /** Denormalized from the Product entity (included in API responses). */
  productName?: string;
  /** Denormalized product kind (included in API responses). */
  productKind?: ProductKind;
  /** What the customer paid for this item in CAD. */
  itemPaid: number;
  /** Size variant (e.g. "M", "L"). */
  itemSize: string | null;
  note: string | null;
}

/** An order placed on a sales platform. All monetary values in CAD. */
export interface Order {
  orderId: number;
  /** Sales channel (e.g. "Instagram", "GRAILED", "In Person"). */
  platform: string;
  /** Shipping cost in CAD. -1 means unknown/pending. */
  shipping: number;
  /** Total revenue in CAD. */
  revenue: number;
  /** Commission and payment processing kept by the platform, in CAD. */
  platformFees: number;
  /** Amount refunded to customer in CAD. */
  refunded: number;
  /** Portion of refund that was reused/recouped. */
  refundedUsed: number;
  customerName: string;
  /** Format: "City, State, COUNTRY". Country is extracted for filtering. */
  shippingLocation: string;
  /** WGS-84 latitude of the shipping destination, or null when ungeocoded. */
  latitude: number | null;
  /** WGS-84 longitude of the shipping destination, or null when ungeocoded. */
  longitude: number | null;
  /** Disputed orders are excluded from analytics views. */
  disputed: boolean;
  /** Draft orders are incomplete and excluded from analytics views. */
  draft: boolean;
  /** ISO date string (YYYY-MM-DD) or null. */
  orderDate: string | null;
  deliveredDate: string | null;
  note: string | null;
  /** Marketplace order ref set by the Gmail import worker; null/absent for manual orders. */
  externalRef?: string | null;
  items: OrderItem[];
}

/** Inbound DTO for creating/updating an order. All monetary values pre-converted to CAD. */
export interface OrderRequest {
  platform: string;
  shipping: number;
  revenue: number;
  platformFees: number;
  refunded: number;
  refundedUsed: number;
  customerName: string;
  shippingLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  disputed: boolean;
  draft: boolean;
  orderDate: string | null;
  deliveredDate: string | null;
  note: string | null;
  items: Omit<OrderItem, 'orderItemId' | 'productName'>[];
}
