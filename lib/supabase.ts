"use client";
import { createClient } from "@supabase/supabase-js";
import type { Category, Ingredient, Member, MenuItem, Sale, StockMovement, Tenant } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local");

/** Browser client. The session is kept in localStorage and refreshed automatically. */
export const supabase = createClient(url, key);

export const MENU_IMAGES = "menu-images";

/* Row → app shape. Columns are snake_case in Postgres, camelCase in the app. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const num = (v: any) => (v == null ? null : Number(v));

export const toTenant = (r: any): Tenant => ({
  id: r.id, name: r.name, currency: r.currency, address: r.address, receiptFooter: r.receipt_footer,
});
export const toMember = (r: any): Member => ({
  id: r.id, tenantId: r.tenant_id, name: r.name, email: r.email, createdAt: r.created_at,
});
export const toCategory = (r: any): Category => ({
  id: r.id, tenantId: r.tenant_id, name: r.name, kind: r.kind, sort: r.sort,
});
export const toIngredient = (r: any): Ingredient => ({
  id: r.id, tenantId: r.tenant_id, name: r.name, unit: r.unit, stock: Number(r.stock),
  lowThreshold: Number(r.low_threshold), deletedAt: r.deleted_at,
});
export const toMenuItem = (r: any): MenuItem => ({
  id: r.id, tenantId: r.tenant_id, categoryId: r.category_id, name: r.name, description: r.description,
  price: r.price, image: r.image, isActive: r.is_active, trackAsSingleItem: r.track_as_single_item,
  recipe: (r.recipe_items ?? []).map((x: any) => ({ ingredientId: x.ingredient_id, qty: Number(x.qty) })),
  deletedAt: r.deleted_at, createdAt: r.created_at, updatedAt: r.updated_at,
});
export const toSale = (r: any): Sale => ({
  id: r.id, tenantId: r.tenant_id, number: r.number, total: r.total, paymentNote: r.payment_note,
  cashReceived: num(r.cash_received), customer: r.customer, table: r.table_label, note: r.note, status: r.status,
  paidAt: r.paid_at, paidBy: r.paid_by, createdBy: r.created_by ?? "", createdAt: r.created_at,
  voidedAt: r.voided_at, voidedBy: r.voided_by,
  items: [...(r.sale_items ?? [])]
    .sort((a: any, b: any) => a.position - b.position)
    .map((x: any) => ({ menuItemId: x.menu_item_id ?? "", name: x.name, price: x.price, qty: x.qty, note: x.note })),
});
/** Sales returned by the create_sale / record_payment / void_sale functions are already camelCase. */
export const fromRpcSale = (r: any, tenantId: string): Sale => ({
  ...r, tenantId, createdBy: r.createdBy ?? "",
  items: (r.items ?? []).map((x: any) => ({ ...x, menuItemId: x.menuItemId ?? "" })),
});
export const toMovement = (r: any): StockMovement => ({
  id: r.id, tenantId: r.tenant_id, ingredientId: r.ingredient_id, delta: Number(r.delta), reason: r.reason,
  note: r.note, saleId: r.sale_id, createdBy: r.created_by ?? "", createdAt: r.created_at,
});
