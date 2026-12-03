"use client";
import { withSession } from "@/lib/with-session";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  SearchLg, Plus, Minus, Trash01, AlertTriangle, XClose, CheckCircle, Printer, ShoppingCart01,
  ChevronRight, Edit05, Receipt, ChevronUp, ClockRewind,
} from "@untitledui/icons";
import { useStore, servingsLeft, recipeUsage } from "@/lib/store";
import { useCart } from "@/lib/cart";
import { formatMoney, orderNo, formatTime, dayKey } from "@/lib/format";
import type { MenuItem, Sale } from "@/lib/types";
import { Badge, Button, EmptyState, IconButton, Input, Modal, Tabs, Textarea, cx } from "@/components/ui";
import { PaymentFields, SaleBadge, cashShort, parseCash, type PayChoice } from "@/components/payment";
import { ProductImage } from "@/components/product";
import { toast } from "@/components/toast";

function SellPage() {
  const { menuItems, categories, ingredients, sales, dismissedAlertKey, dismissAlert } = useStore();
  const cart = useCart();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [sheet, setSheet] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [done, setDone] = useState<Sale | null>(null);

  const live = useMemo(() => menuItems.filter((m) => !m.deletedAt && m.isActive), [menuItems]);
  const catById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const reserved = useMemo(() => recipeUsage(cart.lines, menuItems), [cart.lines, menuItems]);

  const shown = live.filter(
    (m) => (tab === "all" || m.categoryId === tab) && (!q || m.name.toLowerCase().includes(q.toLowerCase())),
  );

  // Out-of-stock banner, as in the reference: name the empty ingredients and what they block.
  const empty = ingredients.filter((i) => !i.deletedAt && i.stock <= 0);
  const blocked = live.filter((m) => m.recipe.some((r) => empty.some((e) => e.id === r.ingredientId)));
  const alertKey = empty.map((e) => e.id).sort().join(",");
  const showAlert = empty.length > 0 && blocked.length > 0 && dismissedAlertKey !== alertKey;

  const today = dayKey(new Date());
  const recent = sales.filter((s) => dayKey(s.createdAt) === today).slice(-8).reverse();

  const lines = cart.lines
    .map((l) => ({ ...l, item: menuItems.find((m) => m.id === l.menuItemId)! }))
    .filter((l) => l.item);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.qty * l.item.price, 0);
  const nextNo = (sales.at(-1)?.number ?? 0) + 1;

  // This page fits the screen on tablet/desktop, so it drops the window's reserved scrollbar
  // strip (see globals.css). An effect, not a CSS :has(), because Next.js keeps visited pages
  // mounted but hidden; React runs this cleanup when the page is hidden.
  useEffect(() => {
    document.documentElement.dataset.fitScreen = "";
    return () => {
      delete document.documentElement.dataset.fitScreen;
    };
  }, []);

  const add = (m: MenuItem) => {
    if (servingsLeft(m, ingredients, reserved) < 1)
      toast.error(`Stock for ${m.name} is short. Added anyway, so check your stock count.`);
    cart.add(m.id);
  };

  return (
    // On tablet/desktop the page is exactly one screen tall: the menu and the order panel
    // scroll on their own. flex-none stops flex-1 from overriding the fixed height.
    <div className="flex min-h-0 flex-1 md:h-dvh md:flex-none">
      {/* Menu column */}
      <div className={cx("@container flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-6 md:py-6 lg:px-8", count > 0 && "max-md:pb-24")}>
        {showAlert && (
          <div className="flex items-start gap-3 rounded-xl bg-warning-primary p-4 ring-1 ring-inset ring-utility-yellow-200" role="status">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-fg-warning-primary" aria-hidden />
            <p className="flex-1 text-sm font-medium text-utility-yellow-700">
              {empty.map((e) => e.name).join(", ")} {empty.length > 1 ? "are" : "is"} out of stock, so{" "}
              {blocked.slice(0, 3).map((b) => b.name).join(", ")}
              {blocked.length > 3 ? ` and ${blocked.length - 3} more` : ""} can’t be made.{" "}
              <Link href="/stock" className="font-semibold underline underline-offset-2">Restock</Link>
            </p>
            <IconButton icon={XClose} label="Dismiss" size="sm" className="-m-1.5" onClick={() => dismissAlert(alertKey)} />
          </div>
        )}

        {recent.length > 0 && (
          <section aria-labelledby="recent-h">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="recent-h" className="text-lg font-semibold text-primary">Today’s orders</h2>
              <Link href="/orders" className="flex items-center gap-1 text-sm font-semibold text-brand-secondary hover:text-brand-secondary_hover">
                View all <ChevronRight className="size-4" />
              </Link>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
              {recent.map((s) => (
                <Link key={s.id} href={`/orders?open=${s.id}`} className="w-52 shrink-0 rounded-xl bg-primary p-3 shadow-xs ring-1 ring-secondary transition-shadow hover:shadow-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <Receipt className="size-4 text-fg-quaternary" aria-hidden /> {orderNo(s.number)}
                    </span>
                    <span className="text-sm font-medium text-brand-secondary">{s.table ? `Table ${s.table}` : formatTime(s.createdAt)}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <SaleBadge sale={s} />
                    <span className="text-sm text-tertiary">{plural(s.items.reduce((n, i) => n + i.qty, 0), "item")}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="menu-h" className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
            <h2 id="menu-h" className="text-lg font-semibold text-primary">Menu</h2>
            <Input icon={SearchLg} placeholder="Search menu" value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="@lg:w-72" aria-label="Search menu" />
          </div>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { id: "all", label: "All", count: live.length },
              ...[...categories].sort((a, b) => a.sort - b.sort).map((c) => ({ id: c.id, label: c.name, count: live.filter((m) => m.categoryId === c.id).length })),
            ]}
          />

          {shown.length === 0 ? (
            <EmptyState icon={SearchLg} title="No menu items found" description={q ? `Nothing matches “${q}”.` : "Add items on the Menu page to start selling."} action={!q && <Link href="/menu"><Button iconLeading={Plus}>Add menu item</Button></Link>} />
          ) : (
            <ul className="grid grid-cols-2 gap-3 @lg:gap-4 @2xl:grid-cols-3 @5xl:grid-cols-4">
              {shown.map((m) => {
                const inCart = cart.lines.find((l) => l.menuItemId === m.id)?.qty ?? 0;
                const left = servingsLeft(m, ingredients);
                const out = left < 1;
                const low = !out && left <= 5;
                const cat = catById[m.categoryId];
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => add(m)}
                      aria-label={`Add ${m.name}, ${formatMoney(m.price)}`}
                      className={cx(
                        "group relative flex w-full cursor-pointer flex-col rounded-xl bg-primary p-2 text-left shadow-xs ring-1 transition-all hover:shadow-md",
                        inCart ? "bg-brand-primary ring-2 ring-brand" : "ring-secondary",
                      )}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg">
                        <ProductImage src={m.image} name={m.name} kind={cat?.kind ?? "others"} className={cx("size-full", out && "opacity-50 grayscale")} />
                        {inCart > 0 && (
                          <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-solid px-1.5 text-xs font-semibold text-white shadow-sm">
                            {inCart}
                          </span>
                        )}
                        {(out || low) && (
                          <span className="absolute bottom-2 left-2">
                            <Badge color={out ? "error" : "warning"} className="bg-primary shadow-xs">{out ? "Out of stock" : `${left} left`}</Badge>
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col gap-0.5 px-1 pb-1 pt-3">
                        <div className="flex flex-col gap-0.5 @3xl:flex-row @3xl:items-start @3xl:justify-between @3xl:gap-2">
                          <span className="line-clamp-2 text-sm font-semibold text-primary @lg:text-md">{m.name}</span>
                          <span className="shrink-0 text-sm font-semibold text-brand-secondary @lg:text-md">{formatMoney(m.price)}</span>
                        </div>
                        <span className="text-sm text-tertiary">{cat?.name}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Order panel: side column on tablet/desktop */}
      <aside className="hidden w-80 shrink-0 flex-col border-l border-secondary bg-primary md:flex lg:w-96" aria-label="Current order">
        <OrderPanel nextNo={nextNo} lines={lines} count={count} total={total} onCharge={() => setCheckout(true)} />
      </aside>

      {/* Phone: summary bar + full sheet */}
      {count > 0 && !sheet && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 p-3 md:hidden">
          <button type="button" onClick={() => setSheet(true)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl bg-brand-solid px-4 py-3 text-white shadow-lg">
            <span className="flex size-8 items-center justify-center rounded-full bg-white/15"><ShoppingCart01 className="size-5" /></span>
            <span className="flex-1 text-left">
              <span className="block text-sm font-semibold">{count} item{count > 1 ? "s" : ""}</span>
              <span className="block text-xs text-white/80">Order {orderNo(nextNo)}</span>
            </span>
            <span className="text-md font-semibold">{formatMoney(total)}</span>
            <ChevronUp className="size-5 text-white/70" />
          </button>
        </div>
      )}
      {sheet && (
        <div className="fixed inset-0 z-50 flex flex-col md:hidden">
          <div className="absolute inset-0 bg-overlay/70" onClick={() => setSheet(false)} aria-hidden />
          <div role="dialog" aria-label="Current order" className="relative mt-auto flex max-h-[92dvh] flex-col rounded-t-2xl bg-primary shadow-xl">
            <OrderPanel nextNo={nextNo} lines={lines} count={count} total={total} onClose={() => setSheet(false)} onCharge={() => setCheckout(true)} />
          </div>
        </div>
      )}

      <CheckoutModal
        open={checkout}
        total={total}
        onClose={() => setCheckout(false)}
        onDone={(s) => {
          setCheckout(false);
          setSheet(false);
          setDone(s);
        }}
      />
      <DoneModal sale={done} onClose={() => setDone(null)} />
    </div>
  );
}

type Line = { menuItemId: string; qty: number; note: string; item: MenuItem };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function OrderPanel({ nextNo, lines, count, total, onCharge, onClose }: { nextNo: number; lines: Line[]; count: number; total: number; onCharge: () => void; onClose?: () => void }) {
  const cart = useCart();
  const categories = useStore((s) => s.categories);
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <>
      <div className="flex items-center justify-between border-b border-secondary px-5 py-4">
        <h2 className="text-lg font-semibold text-primary">New order</h2>
        <div className="flex items-center gap-1">
          {lines.length > 0 && <Button color="tertiary" size="sm" onClick={cart.clear}>Clear</Button>}
          {onClose && <IconButton icon={XClose} label="Close" onClick={onClose} />}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-2 gap-3 border-b border-secondary px-5 py-4">
          <Input label="Customer" placeholder="Name (optional)" value={cart.customer} onChange={(e) => cart.setMeta({ customer: e.target.value })} />
          <Input label="Table" placeholder="e.g. 5" inputMode="numeric" value={cart.table} onChange={(e) => cart.setMeta({ table: e.target.value })} />
          <div>
            <p className="text-sm text-tertiary">Order items</p>
            <p className="text-md font-semibold text-primary">{count}</p>
          </div>
          <div>
            <p className="text-sm text-tertiary">Order ID</p>
            <p className="text-md font-semibold text-primary">{orderNo(nextNo)}</p>
          </div>
        </div>

        {lines.length === 0 ? (
          <EmptyState icon={ShoppingCart01} title="No items yet" description="Tap a menu item to add it to this order." />
        ) : (
          <ul className="flex flex-col divide-y divide-secondary px-5">
            {lines.map((l) => {
              const kind = categories.find((c) => c.id === l.item.categoryId)?.kind ?? "others";
              return (
                <li key={l.menuItemId} className="flex gap-3 py-4">
                  <ProductImage src={l.item.image} name={l.item.name} kind={kind} className="size-16 shrink-0 rounded-lg ring-1 ring-secondary" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-primary">{l.item.name}</p>
                      <p className="shrink-0 text-sm font-semibold text-brand-secondary">{formatMoney(l.item.price * l.qty)}</p>
                    </div>
                    {editing === l.menuItemId ? (
                      <input
                        autoFocus
                        value={l.note}
                        onChange={(e) => cart.setNote(l.menuItemId, e.target.value)}
                        onBlur={() => setEditing(null)}
                        onKeyDown={(e) => e.key === "Enter" && setEditing(null)}
                        placeholder="e.g. less sugar, no ice"
                        className="mt-1 w-full rounded-md bg-primary px-2 py-1 text-sm text-primary shadow-xs ring-1 ring-inset ring-primary outline-none focus:ring-2 focus:ring-brand"
                        aria-label={`Note for ${l.item.name}`}
                      />
                    ) : (
                      <button type="button" onClick={() => setEditing(l.menuItemId)} className="mt-0.5 flex cursor-pointer items-center gap-1 self-start text-left text-sm text-tertiary hover:text-secondary">
                        {l.note || "Add note"} <Edit05 className="size-3.5 text-fg-quaternary" aria-hidden />
                      </button>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <QtyButton label={l.qty === 1 ? `Remove ${l.item.name}` : `Decrease ${l.item.name}`} icon={l.qty === 1 ? Trash01 : Minus} onClick={() => cart.setQty(l.menuItemId, l.qty - 1)} />
                      <span className="w-6 text-center text-sm font-semibold text-primary" aria-live="polite">{l.qty}</span>
                      <QtyButton label={`Increase ${l.item.name}`} icon={Plus} onClick={() => cart.setQty(l.menuItemId, l.qty + 1)} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-secondary px-5 pb-5 pt-4">
        <h3 className="text-sm font-semibold text-primary">Order summary</h3>
        <dl className="mt-3 flex flex-col gap-2 text-sm">
          <div className="flex justify-between"><dt className="text-tertiary">Subtotal</dt><dd className="text-secondary">{formatMoney(total)}</dd></div>
          <div className="flex justify-between border-t border-dashed border-primary pt-3">
            <dt className="text-md font-semibold text-primary">Total amount</dt>
            <dd className="text-xl font-semibold text-brand-secondary">{formatMoney(total)}</dd>
          </div>
        </dl>
        <Button size="xl" className="mt-4 w-full" disabled={!count} onClick={onCharge}>
          {count ? `Charge ${formatMoney(total)}` : "Charge"}
        </Button>
      </div>
    </>
  );
}

function QtyButton({ icon: I, label, onClick }: { icon: typeof Plus; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="flex size-8 cursor-pointer items-center justify-center rounded-lg bg-brand-primary text-fg-brand-secondary ring-1 ring-inset ring-utility-brand-200 hover:bg-brand-secondary">
      <I className="size-4" aria-hidden />
    </button>
  );
}

function CheckoutModal({ open, total, onClose, onDone }: { open: boolean; total: number; onClose: () => void; onDone: (s: Sale) => void }) {
  const createSale = useStore((s) => s.createSale);
  const cart = useCart();
  const [pay, setPay] = useState<PayChoice>("cash");
  const [cash, setCash] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const later = pay === "later";

  const close = () => {
    setError(null);
    onClose();
  };
  const confirm = () => {
    const r = createSale({ lines: cart.lines, paymentNote: pay, cashReceived: pay === "cash" ? parseCash(cash) : null, customer: cart.customer, table: cart.table, note });
    if (!r.ok) return setError(r.error);
    cart.clear();
    setCash("");
    setNote("");
    setPay("cash");
    setError(null);
    onDone(r.value);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Complete order"
      footer={
        <>
          <Button color="secondary" size="lg" onClick={close}>Cancel</Button>
          <Button size="lg" iconLeading={later ? ClockRewind : CheckCircle} onClick={confirm} disabled={cashShort(pay, cash, total)}>
            {later ? "Save as unpaid" : "Complete order"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-xl bg-secondary p-4 text-center">
          <p className="text-sm text-tertiary">Total</p>
          <p className="text-display-sm font-semibold text-primary">{formatMoney(total)}</p>
        </div>
        <PaymentFields total={total} pay={pay} onPay={(p) => { setPay(p); setError(null); }} cash={cash} onCash={setCash} allowLater />
        {later && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-tertiary">The order is served now and waits on the Orders page until you record the payment.</p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Customer" placeholder="e.g. Pak Budi" value={cart.customer} onChange={(e) => { cart.setMeta({ customer: e.target.value }); setError(null); }} />
              <Input label="Table" placeholder="e.g. 5" inputMode="numeric" value={cart.table} onChange={(e) => { cart.setMeta({ table: e.target.value }); setError(null); }} />
            </div>
          </div>
        )}
        <Textarea label="Order note" placeholder="Optional, e.g. takeaway" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
        {error && <p className="text-sm text-error-primary">{error}</p>}
      </div>
    </Modal>
  );
}

function DoneModal({ sale, onClose }: { sale: Sale | null; onClose: () => void }) {
  if (!sale) return null;
  if (sale.status === "unpaid")
    return (
      <Modal
        open
        onClose={onClose}
        icon={ClockRewind}
        iconColor="warning"
        size="sm"
        title={`Order ${orderNo(sale.number)} saved as unpaid`}
        description={`${formatMoney(sale.total)} for ${[sale.customer, sale.table && `table ${sale.table}`].filter(Boolean).join(", ")}. Record the payment on the Orders page when they’re done.`}
        footer={
          <>
            <Link href="/orders"><Button color="secondary" size="lg" className="w-full">Go to orders</Button></Link>
            <Button size="lg" onClick={onClose}>New order</Button>
          </>
        }
      />
    );
  const change = sale.cashReceived != null ? sale.cashReceived - sale.total : null;
  return (
    <Modal
      open
      onClose={onClose}
      icon={CheckCircle}
      iconColor="success"
      size="sm"
      title={`Order ${orderNo(sale.number)} completed`}
      description={`${formatMoney(sale.total)} paid by ${sale.paymentNote === "cash" ? "cash" : "QRIS"}.`}
      footer={
        <>
          <a href={`/receipt/${sale.id}`} target="_blank" rel="noopener"><Button color="secondary" size="lg" iconLeading={Printer} className="w-full">Receipt</Button></a>
          <Button size="lg" onClick={onClose}>New order</Button>
        </>
      }
    >
      {change != null && change > 0 && (
        <div className="flex items-center justify-between rounded-lg bg-success-primary px-4 py-3">
          <span className="text-sm font-medium text-utility-green-700">Change to give</span>
          <span className="text-xl font-semibold text-utility-green-700">{formatMoney(change)}</span>
        </div>
      )}
    </Modal>
  );
}

export default withSession(SellPage);
