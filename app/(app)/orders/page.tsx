"use client";
import { withSession } from "@/lib/with-session";
import { useEffect, useMemo, useState } from "react";
import { Receipt, SearchLg, Printer, SlashCircle01, ChevronLeft, ChevronRight, ClockRewind, CheckCircle, Wallet02 } from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { dayKey, formatDate, formatDateTime, formatMoney, formatTime, orderNo } from "@/lib/format";
import type { Sale } from "@/lib/types";
import { Badge, Button, Card, EmptyState, IconButton, Input, Modal, PageHeader, Tabs, cx } from "@/components/ui";
import { PaymentFields, SaleBadge, cashShort, parseCash, type PayChoice } from "@/components/payment";
import { toast } from "@/components/toast";

type Filter = "all" | "unpaid" | "cash" | "qris" | "void";

const itemCount = (s: Sale) => {
  const n = s.items.reduce((t, i) => t + i.qty, 0);
  return `${n} item${n === 1 ? "" : "s"}`;
};
const who = (s: Sale) => [s.customer, s.table && `Table ${s.table}`].filter(Boolean).join(" · ");

function OrdersPage() {
  const { sales } = useStore();
  const [day, setDay] = useState(() => dayKey(new Date()));
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  // Opened from the Sell screen's "Today's orders" strip. This page only renders on the
  // client (the app shell waits for local data), so reading the URL here is safe.
  const [openId, setOpenId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("open"));
  const [payingId, setPayingId] = useState<string | null>(null);
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, "", "/orders");
  }, []);

  const today = dayKey(new Date());
  const unpaidAll = useMemo(() => sales.filter((s) => s.status === "unpaid"), [sales]);
  const ofDay = useMemo(() => sales.filter((s) => dayKey(s.createdAt) === day).reverse(), [sales, day]);
  const paid = ofDay.filter((s) => s.status === "paid");
  const count = (f: Filter) => ofDay.filter((s) => matches(s, f)).length;
  const shown = ofDay.filter((s) => {
    if (!matches(s, filter)) return false;
    if (!q) return true;
    const t = q.toLowerCase().replace("#", "");
    return String(s.number).padStart(3, "0").includes(t) || s.customer.toLowerCase().includes(t) || s.table === t;
  });

  const shift = (n: number) => {
    const d = new Date(day + "T12:00:00");
    d.setDate(d.getDate() + n);
    setDay(dayKey(d));
  };
  const isToday = day === today;
  const open = sales.find((s) => s.id === openId) ?? null;
  const paying = sales.find((s) => s.id === payingId) ?? null;

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader
        title="Orders"
        description="Every sale and how it was paid. Settle pay-later orders here, or void a mistake to put its ingredients back in stock."
        actions={
          <div className="flex items-center gap-2">
            <IconButton icon={ChevronLeft} label="Previous day" onClick={() => shift(-1)} className="ring-1 ring-inset ring-primary shadow-xs" />
            <input
              type="date"
              value={day}
              max={today}
              onChange={(e) => e.target.value && setDay(e.target.value)}
              aria-label="Day"
              className="h-10 rounded-lg bg-primary px-3 text-sm font-semibold text-secondary shadow-xs ring-1 ring-inset ring-primary outline-none focus:ring-2 focus:ring-brand"
            />
            <IconButton icon={ChevronRight} label="Next day" onClick={() => shift(1)} disabled={isToday} className="ring-1 ring-inset ring-primary shadow-xs" />
          </div>
        }
      />

      {unpaidAll.length > 0 && (
        <Card className="overflow-hidden ring-utility-yellow-200">
          <div className="flex items-center justify-between gap-4 border-b border-secondary bg-warning-primary px-4 py-3 sm:px-6">
            <h2 className="flex items-center gap-2 text-md font-semibold text-utility-yellow-700">
              <ClockRewind className="size-5 text-fg-warning-primary" aria-hidden />
              Waiting for payment
            </h2>
            <span className="text-sm font-semibold text-utility-yellow-700">
              {unpaidAll.length} · {formatMoney(unpaidAll.reduce((t, s) => t + s.total, 0))}
            </span>
          </div>
          <ul className="divide-y divide-secondary">
            {[...unpaidAll].reverse().map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
                <button type="button" onClick={() => setOpenId(s.id)} className="min-w-0 flex-1 cursor-pointer text-left">
                  <p className="truncate text-sm font-semibold text-primary">{who(s) || orderNo(s.number)}</p>
                  <p className="truncate text-sm text-tertiary">
                    {orderNo(s.number)} · {dayKey(s.createdAt) === today ? formatTime(s.createdAt) : formatDateTime(s.createdAt)} · {itemCount(s)}
                  </p>
                </button>
                <span className="shrink-0 text-sm font-semibold text-primary">{formatMoney(s.total)}</span>
                <Button size="sm" iconLeading={Wallet02} onClick={() => setPayingId(s.id)}>
                  <span className="hidden sm:inline">Record payment</span><span className="sm:hidden">Pay</span>
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Mini label={isToday ? "Sales today" : `Sales on ${formatDate(day)}`} value={formatMoney(paid.reduce((s, x) => s + x.total, 0))} />
        <Mini label="Paid orders" value={String(paid.length)} />
        <Mini label="Cash" value={formatMoney(paid.filter((s) => s.paymentNote === "cash").reduce((s, x) => s + x.total, 0))} />
        <Mini label="QRIS" value={formatMoney(paid.filter((s) => s.paymentNote === "qris").reduce((s, x) => s + x.total, 0))} />
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <Tabs className="lg:flex-1" value={filter} onChange={setFilter} items={[
          { id: "all", label: "All", count: ofDay.length },
          { id: "unpaid", label: "Unpaid", count: count("unpaid") },
          { id: "cash", label: "Cash", count: count("cash") },
          { id: "qris", label: "QRIS", count: count("qris") },
          { id: "void", label: "Void", count: count("void") },
        ]} />
        <Input icon={SearchLg} placeholder="Order no., customer or table" value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="lg:w-72" aria-label="Search orders" />
      </div>

      <Card className="overflow-hidden">
        {shown.length === 0 ? (
          <EmptyState icon={Receipt} title="No orders" description={ofDay.length ? "No orders match this view." : `No orders on ${formatDate(day)}.`} />
        ) : (
          <ul className="divide-y divide-secondary">
            <li className="hidden grid-cols-[6rem_5rem_minmax(0,1fr)_7rem_8rem] gap-4 bg-secondary px-6 py-3 text-xs font-medium text-quaternary lg:grid">
              <span>Order</span><span>Time</span><span>Items</span><span>Status</span><span className="text-right">Total</span>
            </li>
            {shown.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => setOpenId(s.id)} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-4 text-left hover:bg-primary_hover lg:grid-cols-[6rem_5rem_minmax(0,1fr)_7rem_8rem] lg:px-6">
                  <span className="text-sm font-semibold text-primary">{orderNo(s.number)}<span className="font-normal text-tertiary lg:hidden"> · {formatTime(s.createdAt)}</span></span>
                  <span className="hidden text-sm text-tertiary lg:block">{formatTime(s.createdAt)}</span>
                  <span className="order-3 truncate text-sm text-tertiary lg:order-none">
                    {s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                    {who(s) && <span className="text-quaternary"> · {who(s)}</span>}
                  </span>
                  <span className="order-4 justify-self-end lg:order-none lg:justify-self-start"><SaleBadge sale={s} /></span>
                  <span className={cx("text-right text-sm font-semibold", s.status === "void" ? "text-quaternary line-through" : "text-primary")}>{formatMoney(s.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {open && !paying && <OrderDetail sale={open} onClose={() => setOpenId(null)} onPay={() => setPayingId(open.id)} />}
      {paying && <RecordPayment sale={paying} onClose={() => setPayingId(null)} onPaid={() => { setPayingId(null); setOpenId(null); }} />}
    </main>
  );
}

function matches(s: Sale, f: Filter) {
  if (f === "all") return true;
  if (f === "unpaid" || f === "void") return s.status === f;
  return s.status === "paid" && s.paymentNote === f;
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="truncate text-sm font-medium text-tertiary">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold text-primary sm:text-xl">{value}</p>
    </Card>
  );
}

function RecordPayment({ sale, onClose, onPaid }: { sale: Sale; onClose: () => void; onPaid: () => void }) {
  const recordPayment = useStore((s) => s.recordPayment);
  const [pay, setPay] = useState<PayChoice>("cash");
  const [cash, setCash] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (pay === "later") return;
    const received = pay === "cash" ? parseCash(cash) : null;
    const r = recordPayment(sale.id, pay, received);
    if (!r.ok) return setError(r.error);
    const change = received != null ? received - sale.total : 0;
    toast.success(`Order ${orderNo(sale.number)} paid${change > 0 ? `. Change ${formatMoney(change)}` : ""}`);
    onPaid();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Record payment"
      description={[orderNo(sale.number), who(sale)].filter(Boolean).join(" · ")}
      footer={
        <>
          <Button color="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button size="lg" iconLeading={CheckCircle} onClick={save} disabled={cashShort(pay, cash, sale.total)}>Mark as paid</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-xl bg-secondary p-4 text-center">
          <p className="text-sm text-tertiary">Amount due</p>
          <p className="text-display-sm font-semibold text-primary">{formatMoney(sale.total)}</p>
        </div>
        <PaymentFields total={sale.total} pay={pay} onPay={setPay} cash={cash} onCash={setCash} />
        {error && <p className="text-sm text-error-primary">{error}</p>}
      </div>
    </Modal>
  );
}

function OrderDetail({ sale, onClose, onPay }: { sale: Sale; onClose: () => void; onPay: () => void }) {
  const { members, voidSale } = useStore();
  const [confirm, setConfirm] = useState(false);
  const by = (id: string | null | undefined) => members.find((m) => m.id === id)?.name ?? "Removed user";
  const change = sale.cashReceived != null ? sale.cashReceived - sale.total : null;
  const paidLater = sale.status === "paid" && sale.paidAt && new Date(sale.paidAt).getTime() - new Date(sale.createdAt).getTime() > 60_000;

  if (confirm)
    return (
      <Modal
        open
        onClose={() => setConfirm(false)}
        icon={SlashCircle01}
        iconColor="error"
        size="sm"
        title={`Void order ${orderNo(sale.number)}?`}
        description="It stays in the list marked as void, drops out of your sales totals, and its ingredients go back into stock. You can’t undo this."
        footer={
          <>
            <Button color="secondary" size="lg" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button color="destructive" size="lg" onClick={() => {
              const r = voidSale(sale.id);
              if (!r.ok) toast.error(r.error); else toast.success(`Order ${orderNo(sale.number)} voided`);
              setConfirm(false);
            }}>Void order</Button>
          </>
        }
      />
    );

  return (
    <Modal
      open
      onClose={onClose}
      title={`Order ${orderNo(sale.number)}`}
      description={`${formatDateTime(sale.createdAt)} · by ${by(sale.createdBy)}`}
      footer={
        <>
          {sale.status !== "void" && <Button color="secondary-destructive" size="lg" iconLeading={SlashCircle01} className="sm:mr-auto" onClick={() => setConfirm(true)}>Void</Button>}
          <a href={`/receipt/${sale.id}`} target="_blank" rel="noopener"><Button color="secondary" size="lg" iconLeading={Printer} className="w-full">{sale.status === "unpaid" ? "Bill" : "Receipt"}</Button></a>
          {sale.status === "unpaid" ? (
            <Button size="lg" iconLeading={Wallet02} onClick={onPay}>Record payment</Button>
          ) : (
            <Button size="lg" onClick={onClose}>Close</Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <SaleBadge sale={sale} />
          {sale.table && <Badge>Table {sale.table}</Badge>}
          {sale.customer && <Badge>{sale.customer}</Badge>}
        </div>
        {sale.status === "unpaid" && <p className="text-sm text-tertiary">Served and waiting for payment. Ingredients are already taken out of stock.</p>}
        {paidLater && <p className="text-sm text-tertiary">Paid later, {formatDateTime(sale.paidAt!)} · recorded by {by(sale.paidBy)}.</p>}
        {sale.status === "void" && sale.voidedAt && <p className="text-sm text-tertiary">Voided {formatDateTime(sale.voidedAt)} by {by(sale.voidedBy)}.</p>}
        <ul className="divide-y divide-secondary rounded-xl ring-1 ring-secondary">
          {sale.items.map((i, n) => (
            <li key={n} className="flex items-start justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-primary">{i.qty}× {i.name}</p>
                {i.note && <p className="text-sm text-tertiary">{i.note}</p>}
              </div>
              <p className="shrink-0 text-sm text-secondary">{formatMoney(i.price * i.qty)}</p>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between text-md font-semibold"><dt className="text-primary">{sale.status === "unpaid" ? "Amount due" : "Total"}</dt><dd className="text-primary">{formatMoney(sale.total)}</dd></div>
          {sale.cashReceived != null && <div className="flex justify-between"><dt className="text-tertiary">Cash received</dt><dd className="text-secondary">{formatMoney(sale.cashReceived)}</dd></div>}
          {change != null && <div className="flex justify-between"><dt className="text-tertiary">Change</dt><dd className="text-secondary">{formatMoney(change)}</dd></div>}
        </dl>
        {sale.note && <p className="rounded-lg bg-secondary px-4 py-3 text-sm text-secondary">{sale.note}</p>}
      </div>
    </Modal>
  );
}

export default withSession(OrdersPage);
