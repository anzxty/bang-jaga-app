"use client";
// App state, backed by Supabase. Screens read from this store; every change updates it right away
// (so the till never waits on the network) and is then saved to Supabase. Sales, payments, voids and
// stock changes run as database functions in one transaction. If a save fails, the error shows as a
// toast and the store reloads from the database.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { MAX_MEMBERS } from "./seed";
import { uid } from "./format";
import {
  supabase, MENU_IMAGES, fromRpcSale, toCategory, toIngredient, toMember, toMenuItem, toMovement, toSale, toTenant,
} from "./supabase";
import { toast } from "@/components/toast";
import type {
  CartLine, Category, Ingredient, Member, MenuItem, MovementReason, PaymentNote, Sale, StockMovement, Tenant, Unit,
} from "./types";

type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

export interface MenuItemInput {
  name: string;
  description: string;
  categoryId: string;
  price: number;
  image: string | null;
  isActive: boolean;
  trackAsSingleItem: boolean;
  recipe: { ingredientId: string; qty: number }[];
  /** Single items only: unit and opening stock of the 1:1 stock row. */
  singleUnit?: Unit;
  openingStock?: number;
}

export interface CheckoutInput {
  lines: CartLine[];
  /** "later" saves the order as unpaid; payment is recorded from the Orders page. */
  paymentNote: PaymentNote | "later";
  cashReceived: number | null;
  customer: string;
  table: string;
  note: string;
}

interface Data {
  tenant: Tenant;
  members: Member[];
  categories: Category[];
  menuItems: MenuItem[];
  ingredients: Ingredient[];
  sales: Sale[];
  stockMovements: StockMovement[];
}

interface State extends Data {
  /** True once we know whether someone is logged in (and their shop's data is loaded). */
  loaded: boolean;
  sessionMemberId: string | null;
  theme: "light" | "dark";
  dismissedAlertKey: string | null;

  init(): Promise<void>;
  reload(): Promise<void>;
  login(email: string, password: string): Promise<Result<Member>>;
  logout(): Promise<void>;

  saveMenuItem(id: string | null, input: MenuItemInput): Result<MenuItem>;
  deleteMenuItem(id: string): void;
  toggleMenuItem(id: string): void;

  addCategory(name: string): Result<Category>;
  renameCategory(id: string, name: string): void;
  deleteCategory(id: string): Result;

  saveIngredient(id: string | null, input: { name: string; unit: Unit; lowThreshold: number; openingStock?: number }): Result<Ingredient>;
  deleteIngredient(id: string): Result;
  adjustStock(ingredientId: string, delta: number, reason: MovementReason, note: string): Result;

  createSale(input: CheckoutInput): Result<Sale>;
  /** Settle a pay-later order. */
  recordPayment(id: string, paymentNote: PaymentNote, cashReceived: number | null): Result<Sale>;
  voidSale(id: string): Result;

  addMember(input: { name: string; email: string; password: string }): Promise<Result<Member>>;
  removeMember(id: string): Promise<Result>;

  updateTenant(patch: Partial<Pick<Tenant, "name" | "address" | "receiptFooter">>): void;
  updateName(name: string): void;
  changePassword(current: string, next: string): Promise<Result>;
  setTheme(t: "light" | "dark"): void;
  dismissAlert(key: string): void;
  resetDemo(): Promise<Result>;
}

const iso = () => new Date().toISOString();
const err = (error: string) => ({ ok: false as const, error });
const ok = <T,>(value: T) => ({ ok: true as const, value });

const emptyData = (): Data => ({
  tenant: { id: "", name: "", currency: "IDR", address: "", receiptFooter: "" },
  members: [], categories: [], menuItems: [], ingredients: [], sales: [], stockMovements: [],
});

/** How far back Orders, Summary and stock history look. Unpaid orders always load. */
const HISTORY_DAYS = 60;

async function fetchShop(userId: string): Promise<Data | null> {
  const { data: me, error } = await supabase.from("members").select("tenant_id").eq("id", userId).maybeSingle();
  if (error) throw error;
  if (!me) return null;
  const since = new Date(Date.now() - HISTORY_DAYS * 864e5).toISOString();
  const [tenant, members, categories, ingredients, menuItems, sales, movements] = await Promise.all([
    supabase.from("tenants").select("*").eq("id", me.tenant_id).single(),
    supabase.from("members").select("*").order("created_at"),
    supabase.from("categories").select("*").order("sort"),
    supabase.from("ingredients").select("*").order("name"),
    supabase.from("menu_items").select("*, recipe_items(ingredient_id, qty)").order("created_at"),
    supabase.from("sales").select("*, sale_items(*)").or(`created_at.gte.${since},status.eq.unpaid`).order("created_at").limit(5000),
    supabase.from("stock_movements").select("*").gte("created_at", since).order("created_at").limit(5000),
  ]);
  for (const r of [tenant, members, categories, ingredients, menuItems, sales, movements]) if (r.error) throw r.error;
  return {
    tenant: toTenant(tenant.data),
    members: members.data!.map(toMember),
    categories: categories.data!.map(toCategory),
    ingredients: ingredients.data!.map(toIngredient),
    menuItems: menuItems.data!.map(toMenuItem),
    sales: sales.data!.map(toSale),
    stockMovements: movements.data!.map(toMovement),
  };
}

let started = false;

export const useStore = create<State>()(
  persist(
    (set, get) => {
      /** Run a save in the background. On failure: tell the user and reload from the database. */
      const save = (label: string, work: () => PromiseLike<{ error: { message: string } | null }> | Promise<void>) => {
        void (async () => {
          try {
            const r = await work();
            if (r && r.error) throw new Error(r.error.message);
          } catch (e) {
            toast.error(`${label}: ${e instanceof Error ? e.message : "couldn't save"}. Reloading.`);
            await get().reload();
          }
        })();
      };
      const tenantId = () => get().tenant.id;
      const me = () => get().sessionMemberId ?? "";

      const load = async (userId: string) => {
        const data = await fetchShop(userId);
        if (!data) {
          await supabase.auth.signOut();
          set({ ...emptyData(), sessionMemberId: null, loaded: true });
          return false;
        }
        set({ ...data, sessionMemberId: userId, loaded: true });
        return true;
      };

      return {
        ...emptyData(),
        loaded: false,
        sessionMemberId: null,
        theme: "light",
        dismissedAlertKey: null,

        async init() {
          if (started) return;
          started = true;
          supabase.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_OUT") set({ ...emptyData(), sessionMemberId: null, loaded: true });
          });
          // Pick up changes made on other devices when the app comes back to the front.
          let last = Date.now();
          document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible" && get().sessionMemberId && Date.now() - last > 30_000) {
              last = Date.now();
              void get().reload();
            }
          });
          const { data } = await supabase.auth.getSession();
          if (!data.session) {
            set({ loaded: true });
            return;
          }
          try {
            await load(data.session.user.id);
          } catch {
            toast.error("Couldn't load your shop. Check your connection and refresh.");
            set({ loaded: true });
          }
        },
        async reload() {
          const id = get().sessionMemberId;
          if (!id) return;
          try {
            const data = await fetchShop(id);
            if (data) set(data);
          } catch {
            toast.error("Couldn't refresh. Check your connection.");
          }
        },

        async login(email, password) {
          const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (error || !data.user) {
            return err(error?.message === "Invalid login credentials" || !error ? "Email or password is incorrect." : error.message);
          }
          try {
            if (!(await load(data.user.id))) return err("This account isn't part of a shop yet.");
          } catch {
            return err("Couldn't load your shop. Check your connection and try again.");
          }
          return ok(get().members.find((m) => m.id === data.user.id)!);
        },
        async logout() {
          await supabase.auth.signOut();
          set({ ...emptyData(), sessionMemberId: null, loaded: true });
        },

        saveMenuItem(id, input) {
          const name = input.name.trim();
          if (!name) return err("Please enter a menu name.");
          if (!(input.price >= 0)) return err("Please enter a valid price.");
          const s = get();
          let ingredients = s.ingredients;
          let recipe = input.recipe.filter((r) => r.ingredientId && r.qty > 0);
          /** Packaged goods: the stock row to create or rename before the item is saved. */
          let single: { ingredient: Ingredient; isNew: boolean; opening: number } | null = null;

          if (input.trackAsSingleItem) {
            const existing = id ? s.menuItems.find((m) => m.id === id) : null;
            const linkedId = existing?.trackAsSingleItem ? existing.recipe[0]?.ingredientId : undefined;
            const linked = linkedId ? ingredients.find((i) => i.id === linkedId) : undefined;
            if (linked) {
              const updated = { ...linked, name, unit: input.singleUnit ?? linked.unit };
              ingredients = ingredients.map((i) => (i.id === linked.id ? updated : i));
              single = { ingredient: updated, isNew: false, opening: 0 };
            } else {
              const opening = Math.max(0, input.openingStock ?? 0);
              const created: Ingredient = {
                id: uid(), tenantId: tenantId(), name, unit: input.singleUnit ?? "pcs", stock: opening, lowThreshold: 5, deletedAt: null,
              };
              ingredients = [...ingredients, created];
              single = { ingredient: created, isNew: true, opening };
            }
            recipe = [{ ingredientId: single.ingredient.id, qty: 1 }];
          }

          const base = {
            name, description: input.description.trim(), categoryId: input.categoryId, price: Math.round(input.price),
            image: input.image, isActive: input.isActive, trackAsSingleItem: input.trackAsSingleItem, recipe, updatedAt: iso(),
          };
          const saved: MenuItem = id
            ? { ...s.menuItems.find((m) => m.id === id)!, ...base }
            : { id: uid(), tenantId: tenantId(), deletedAt: null, createdAt: iso(), ...base };
          set({
            menuItems: id ? s.menuItems.map((m) => (m.id === id ? saved : m)) : [...s.menuItems, saved],
            ingredients,
          });

          save("Menu item not saved", async () => {
            if (single?.isNew) {
              const { ingredient: i, opening } = single;
              const r = await supabase.from("ingredients").insert({ id: i.id, tenant_id: i.tenantId, name: i.name, unit: i.unit, low_threshold: i.lowThreshold });
              if (r.error) throw new Error(r.error.message);
              if (opening > 0) {
                const a = await supabase.rpc("adjust_stock", { p_id: uid(), p_ingredient: i.id, p_delta: opening, p_reason: "restock", p_note: "Opening stock" });
                if (a.error) throw new Error(a.error.message);
              }
            } else if (single) {
              const r = await supabase.from("ingredients").update({ name: single.ingredient.name, unit: single.ingredient.unit }).eq("id", single.ingredient.id);
              if (r.error) throw new Error(r.error.message);
            }
            let image = saved.image;
            if (image?.startsWith("data:")) {
              const blob = await (await fetch(image)).blob();
              const path = `${saved.tenantId}/${saved.id}-${Date.now()}.webp`;
              const up = await supabase.storage.from(MENU_IMAGES).upload(path, blob, { contentType: blob.type || "image/webp" });
              if (up.error) throw new Error(up.error.message);
              image = supabase.storage.from(MENU_IMAGES).getPublicUrl(path).data.publicUrl;
            }
            const r = await supabase.rpc("save_menu_item", { p_item: { ...saved, image } });
            if (r.error) throw new Error(r.error.message);
            if (image !== saved.image) set((st) => ({ menuItems: st.menuItems.map((m) => (m.id === saved.id ? { ...m, image } : m)) }));
          });
          return ok(saved);
        },
        deleteMenuItem(id) {
          const deletedAt = iso();
          set((s) => ({ menuItems: s.menuItems.map((m) => (m.id === id ? { ...m, deletedAt } : m)) }));
          save("Couldn't delete", () => supabase.from("menu_items").update({ deleted_at: deletedAt }).eq("id", id));
        },
        toggleMenuItem(id) {
          const item = get().menuItems.find((m) => m.id === id);
          if (!item) return;
          set((s) => ({ menuItems: s.menuItems.map((m) => (m.id === id ? { ...m, isActive: !m.isActive, updatedAt: iso() } : m)) }));
          save("Couldn't update", () => supabase.from("menu_items").update({ is_active: !item.isActive, updated_at: iso() }).eq("id", id));
        },

        addCategory(name) {
          const n = name.trim();
          if (!n) return err("Please enter a category name.");
          const s = get();
          if (s.categories.some((c) => c.name.toLowerCase() === n.toLowerCase())) return err("That category already exists.");
          const c: Category = { id: uid(), tenantId: tenantId(), name: n, kind: "others", sort: s.categories.length + 1 };
          set({ categories: [...s.categories, c] });
          save("Category not saved", () => supabase.from("categories").insert({ id: c.id, tenant_id: c.tenantId, name: c.name, kind: c.kind, sort: c.sort }));
          return ok(c);
        },
        renameCategory(id, name) {
          const n = name.trim();
          if (!n) return;
          set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, name: n } : c)) }));
          save("Category not renamed", () => supabase.from("categories").update({ name: n }).eq("id", id));
        },
        deleteCategory(id) {
          const s = get();
          if (s.menuItems.some((m) => m.categoryId === id && !m.deletedAt))
            return err("Move or delete the menu items in this category first.");
          if (s.menuItems.some((m) => m.categoryId === id))
            return err("Deleted menu items still point to this category, so it can't be removed. Rename it instead.");
          set({ categories: s.categories.filter((c) => c.id !== id) });
          save("Category not deleted", () => supabase.from("categories").delete().eq("id", id));
          return ok(undefined);
        },

        saveIngredient(id, input) {
          const name = input.name.trim();
          if (!name) return err("Please enter an ingredient name.");
          const s = get();
          const lowThreshold = Math.max(0, input.lowThreshold);
          if (id) {
            set({ ingredients: s.ingredients.map((i) => (i.id === id ? { ...i, name, unit: input.unit, lowThreshold } : i)) });
            save("Changes not saved", () => supabase.from("ingredients").update({ name, unit: input.unit, low_threshold: lowThreshold }).eq("id", id));
            return ok(get().ingredients.find((i) => i.id === id)!);
          }
          const opening = Math.max(0, input.openingStock ?? 0);
          const created: Ingredient = { id: uid(), tenantId: tenantId(), name, unit: input.unit, stock: opening, lowThreshold, deletedAt: null };
          const mvId = uid();
          set({
            ingredients: [...s.ingredients, created],
            stockMovements: opening > 0 ? [...s.stockMovements, mv(mvId, created, opening, "restock", "Opening stock", null, me())] : s.stockMovements,
          });
          save("Ingredient not saved", async () => {
            const r = await supabase.from("ingredients").insert({ id: created.id, tenant_id: created.tenantId, name, unit: input.unit, low_threshold: lowThreshold });
            if (r.error) throw new Error(r.error.message);
            if (opening > 0) {
              const a = await supabase.rpc("adjust_stock", { p_id: mvId, p_ingredient: created.id, p_delta: opening, p_reason: "restock", p_note: "Opening stock" });
              if (a.error) throw new Error(a.error.message);
            }
          });
          return ok(created);
        },
        deleteIngredient(id) {
          const s = get();
          const usedBy = s.menuItems.filter((m) => !m.deletedAt && m.recipe.some((r) => r.ingredientId === id));
          if (usedBy.length) return err(`Used in ${usedBy.map((m) => m.name).join(", ")}. Remove it from those recipes first.`);
          const deletedAt = iso();
          set({ ingredients: s.ingredients.map((i) => (i.id === id ? { ...i, deletedAt } : i)) });
          save("Couldn't delete", () => supabase.from("ingredients").update({ deleted_at: deletedAt }).eq("id", id));
          return ok(undefined);
        },
        adjustStock(ingredientId, delta, reason, note) {
          if (!delta || !Number.isFinite(delta)) return err("Please enter a quantity.");
          const s = get();
          const ing = s.ingredients.find((i) => i.id === ingredientId);
          if (!ing) return err("Ingredient not found.");
          const mvId = uid();
          set({
            ingredients: s.ingredients.map((i) => (i.id === ingredientId ? { ...i, stock: round(i.stock + delta) } : i)),
            stockMovements: [...s.stockMovements, mv(mvId, ing, delta, reason, note, null, me())],
          });
          save("Stock change not saved", () =>
            supabase.rpc("adjust_stock", { p_id: mvId, p_ingredient: ingredientId, p_delta: round(delta), p_reason: reason, p_note: note }),
          );
          return ok(undefined);
        },

        createSale(input) {
          const s = get();
          const lines = input.lines.filter((l) => l.qty > 0);
          if (!lines.length) return err("Add at least one item.");
          const items = lines.map((l) => {
            const m = s.menuItems.find((x) => x.id === l.menuItemId)!;
            return { menuItemId: m.id, name: m.name, price: m.price, qty: l.qty, note: l.note.trim() };
          });
          const total = items.reduce((sum, x) => sum + x.price * x.qty, 0);
          const later = input.paymentNote === "later";
          if (later && !input.customer.trim() && !input.table.trim())
            return err("Add a customer name or table so you can find this order when they pay.");
          if (input.paymentNote === "cash" && input.cashReceived != null && input.cashReceived < total)
            return err("Cash received is less than the total.");

          const now = iso();
          const sale: Sale = {
            // The order number shown here is a best guess; the database assigns the real one.
            id: uid(), tenantId: tenantId(), number: Math.max(0, ...s.sales.map((x) => x.number)) + 1, items, total,
            paymentNote: later ? null : (input.paymentNote as PaymentNote),
            cashReceived: input.paymentNote === "cash" ? input.cashReceived : null,
            customer: input.customer.trim(), table: input.table.trim(), note: input.note.trim(),
            status: later ? "unpaid" : "paid", paidAt: later ? null : now, paidBy: later ? null : me(),
            createdBy: me(), createdAt: now, voidedAt: null, voidedBy: null,
          };
          const usage = recipeUsage(items, s.menuItems);
          set({
            sales: [...s.sales, sale],
            ingredients: s.ingredients.map((i) => (usage[i.id] ? { ...i, stock: round(i.stock - usage[i.id]!) } : i)),
            stockMovements: [
              ...s.stockMovements,
              ...Object.entries(usage).map(([ingId, q]) => mv(uid(), { id: ingId, tenantId: sale.tenantId }, -q, "sale", orderLabel(sale.number), sale.id, me())),
            ],
          });
          save("Order not saved", async () => {
            const r = await supabase.rpc("create_sale", {
              p_id: sale.id, p_lines: lines, p_payment: input.paymentNote, p_cash: sale.cashReceived,
              p_customer: sale.customer, p_table: sale.table, p_note: sale.note,
            });
            if (r.error) throw new Error(r.error.message);
            replaceSale(r.data);
          });
          return ok(sale);
        },
        recordPayment(id, paymentNote, cashReceived) {
          const s = get();
          const sale = s.sales.find((x) => x.id === id);
          if (!sale || sale.status !== "unpaid") return err("This order isn’t waiting for payment.");
          if (paymentNote === "cash" && cashReceived != null && cashReceived < sale.total)
            return err("Cash received is less than the total.");
          const paid: Sale = {
            ...sale, status: "paid", paymentNote, cashReceived: paymentNote === "cash" ? cashReceived : null, paidAt: iso(), paidBy: me(),
          };
          set({ sales: s.sales.map((x) => (x.id === id ? paid : x)) });
          save("Payment not saved", async () => {
            const r = await supabase.rpc("record_payment", { p_id: id, p_payment: paymentNote, p_cash: paid.cashReceived });
            if (r.error) throw new Error(r.error.message);
            replaceSale(r.data);
          });
          return ok(paid);
        },
        voidSale(id) {
          const s = get();
          const sale = s.sales.find((x) => x.id === id);
          if (!sale || sale.status === "void") return err("This order is already void.");
          // Put back what the sale took out, as recorded at the time of sale.
          const taken: Record<string, number> = {};
          for (const m of s.stockMovements) if (m.saleId === id && m.reason === "sale") taken[m.ingredientId] = (taken[m.ingredientId] ?? 0) - m.delta;
          set({
            sales: s.sales.map((x) => (x.id === id ? { ...x, status: "void", voidedAt: iso(), voidedBy: me() } : x)),
            ingredients: s.ingredients.map((i) => (taken[i.id] ? { ...i, stock: round(i.stock + taken[i.id]!) } : i)),
            stockMovements: [
              ...s.stockMovements,
              ...Object.entries(taken).map(([ingId, q]) => mv(uid(), { id: ingId, tenantId: sale.tenantId }, q, "void", `${orderLabel(sale.number)} voided`, sale.id, me())),
            ],
          });
          save("Void not saved", async () => {
            const r = await supabase.rpc("void_sale", { p_id: id });
            if (r.error) throw new Error(r.error.message);
            replaceSale(r.data);
          });
          return ok(undefined);
        },

        async addMember(input) {
          if (get().members.length >= MAX_MEMBERS) return err(`Your plan allows up to ${MAX_MEMBERS} users.`);
          if (!input.name.trim()) return err("Please enter a name.");
          const email = input.email.trim().toLowerCase();
          if (!/^\S+@\S+\.\S+$/.test(email)) return err("Please enter a valid email address.");
          if (get().members.some((m) => m.email.toLowerCase() === email)) return err("This email is already on your team.");
          if (input.password.length < 8) return err("Temporary password must be at least 8 characters.");
          const r = await callTeam({ action: "add", name: input.name.trim(), email, password: input.password });
          if (!r.ok) return r;
          const m = toMember({ ...(r.value as { member: object }).member, tenant_id: tenantId() });
          set((s) => ({ members: [...s.members, m] }));
          return ok(m);
        },
        async removeMember(id) {
          const s = get();
          if (id === s.sessionMemberId) return err("You can't remove yourself.");
          if (s.members.length <= 1) return err("A shop needs at least one user.");
          const r = await callTeam({ action: "remove", id });
          if (!r.ok) return r;
          set((st) => ({ members: st.members.filter((m) => m.id !== id) }));
          return ok(undefined);
        },

        updateTenant(patch) {
          set((s) => ({ tenant: { ...s.tenant, ...patch } }));
          const t = get().tenant;
          save("Shop details not saved", () =>
            supabase.from("tenants").update({ name: t.name, address: t.address, receipt_footer: t.receiptFooter }).eq("id", t.id),
          );
        },
        updateName(name) {
          const n = name.trim();
          if (!n) return;
          set((s) => ({ members: s.members.map((m) => (m.id === s.sessionMemberId ? { ...m, name: n } : m)) }));
          save("Name not saved", () => supabase.from("members").update({ name: n }).eq("id", me()));
        },
        async changePassword(current, next) {
          const email = get().members.find((m) => m.id === me())?.email;
          if (!email) return err("Please log in again.");
          const check = await supabase.auth.signInWithPassword({ email, password: current });
          if (check.error) return err("Current password is incorrect.");
          const { error } = await supabase.auth.updateUser({ password: next });
          if (error) return err(error.message);
          return ok(undefined);
        },
        setTheme: (theme) => set({ theme }),
        dismissAlert: (key) => set({ dismissedAlertKey: key }),
        async resetDemo() {
          const { error } = await supabase.rpc("reset_demo");
          if (error) return err(error.message);
          await get().reload();
          set({ dismissedAlertKey: null });
          return ok(undefined);
        },
      };

      function replaceSale(row: unknown) {
        const fresh = fromRpcSale(row, get().tenant.id);
        set((s) => ({
          sales: s.sales.map((x) => (x.id === fresh.id ? fresh : x)),
          stockMovements: s.stockMovements.map((m) =>
            m.saleId === fresh.id && m.reason === "sale" ? { ...m, note: orderLabel(fresh.number) } : m,
          ),
        }));
      }
    },
    {
      // Only device preferences stay in the browser; shop data lives in Supabase.
      name: "bang-jaga-app",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ theme: s.theme, dismissedAlertKey: s.dismissedAlertKey }),
      migrate: (old) => {
        const o = (old ?? {}) as Partial<State>;
        return { theme: o.theme ?? "light", dismissedAlertKey: o.dismissedAlertKey ?? null } as State;
      },
      skipHydration: true,
    },
  ),
);

async function callTeam(body: Record<string, string>): Promise<Result<unknown>> {
  const { data, error } = await supabase.functions.invoke("team", { body });
  if (error) {
    // The function answers errors as { error: "..." }; read it when available.
    const ctx = (error as { context?: Response }).context;
    try {
      const j = ctx ? await ctx.json() : null;
      if (j?.error) return err(j.error);
    } catch { /* fall through */ }
    return err("Couldn't reach the server. Try again.");
  }
  return ok(data);
}

function mv(
  id: string, ing: { id: string; tenantId: string }, delta: number, reason: MovementReason, note: string, saleId: string | null, by: string,
): StockMovement {
  return { id, tenantId: ing.tenantId, ingredientId: ing.id, delta: round(delta), reason, note, saleId, createdBy: by, createdAt: iso() };
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const orderLabel = (n: number) => `Order #${String(n).padStart(3, "0")}`;

/** Total ingredient usage for a set of sold items, keyed by ingredient id. */
export function recipeUsage(items: { menuItemId: string; qty: number }[], menuItems: MenuItem[]) {
  const usage: Record<string, number> = {};
  for (const it of items) {
    const m = menuItems.find((x) => x.id === it.menuItemId);
    for (const r of m?.recipe ?? []) usage[r.ingredientId] = (usage[r.ingredientId] ?? 0) + r.qty * it.qty;
  }
  return usage;
}

/** How many more of `item` can be made, given stock minus what is already reserved by the cart. */
export function servingsLeft(item: MenuItem, ingredients: Ingredient[], reserved: Record<string, number> = {}) {
  if (!item.recipe.length) return Infinity;
  let left = Infinity;
  for (const r of item.recipe) {
    const i = ingredients.find((x) => x.id === r.ingredientId);
    const available = (i?.stock ?? 0) - (reserved[r.ingredientId] ?? 0);
    left = Math.min(left, Math.floor(Math.max(0, available) / r.qty));
  }
  return left;
}

export const isLow = (i: Ingredient) => i.stock <= i.lowThreshold;
