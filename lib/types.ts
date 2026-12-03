// App-side shapes of the Supabase tables (see lib/supabase.ts for the row mapping).

export type ID = string;

export type CategoryKind = "coffee" | "non-coffee" | "food" | "others";

export interface Tenant {
  id: ID;
  name: string;
  currency: "IDR";
  receiptFooter: string;
  address: string;
}

export interface Member {
  id: ID;
  tenantId: ID;
  name: string;
  email: string;
  createdAt: string;
}

export interface Category {
  id: ID;
  tenantId: ID;
  name: string;
  kind: CategoryKind;
  sort: number;
}

export interface RecipeLine {
  ingredientId: ID;
  qty: number;
}

export interface MenuItem {
  id: ID;
  tenantId: ID;
  categoryId: ID;
  name: string;
  description: string;
  price: number;
  /** Public Storage URL, or a data URL while a new picture is uploading. */
  image: string | null;
  isActive: boolean;
  /** Packaged goods (cigarettes, bottled drinks) sold as-is, 1:1 with one stock row. */
  trackAsSingleItem: boolean;
  recipe: RecipeLine[];
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type Unit = "g" | "ml" | "pcs" | "pack";

export interface Ingredient {
  id: ID;
  tenantId: ID;
  name: string;
  unit: Unit;
  stock: number;
  lowThreshold: number;
  deletedAt: string | null;
}

export type PaymentNote = "cash" | "qris";
export type SaleStatus = "paid" | "unpaid" | "void";

export interface SaleItem {
  menuItemId: ID;
  name: string;
  price: number;
  qty: number;
  note: string;
}

export interface Sale {
  id: ID;
  tenantId: ID;
  number: number;
  items: SaleItem[];
  total: number;
  /** Null while the order is unpaid (pay later). */
  paymentNote: PaymentNote | null;
  cashReceived: number | null;
  customer: string;
  table: string;
  note: string;
  status: SaleStatus;
  /** When payment was recorded; differs from createdAt for pay-later orders. */
  paidAt?: string | null;
  paidBy?: ID | null;
  createdBy: ID;
  createdAt: string;
  voidedAt: string | null;
  voidedBy: ID | null;
}

export type MovementReason = "sale" | "void" | "restock" | "adjust" | "waste";

export interface StockMovement {
  id: ID;
  tenantId: ID;
  ingredientId: ID;
  delta: number;
  reason: MovementReason;
  note: string;
  saleId: ID | null;
  createdBy: ID;
  createdAt: string;
}

export interface CartLine {
  menuItemId: ID;
  qty: number;
  note: string;
}
