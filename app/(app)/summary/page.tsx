"use client";
import { withSession } from "@/lib/with-session";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, CheckCircle } from "@untitledui/icons";
import { useStore, isLow } from "@/lib/store";
import { dayKey, formatMoney, formatNumber } from "@/lib/format";
import { Badge, ButtonGroup, Card, PageHeader, cx } from "@/components/ui";

type Range = "today" | "week";

function SummaryPage() {
  const { sales, ingredients } = useStore();
  const [range, setRange] = useState<Range>("today");

  const days = useMemo(() => {
    const out: string[] = [];
    for (let i = range === "today" ? 0 : 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push(dayKey(d));
    }
    return out;
  }, [range]);

  const paid = sales.filter((s) => s.status === "paid" && days.includes(dayKey(s.createdAt)));
  const revenue = paid.reduce((s, x) => s + x.total, 0);
  const itemsSold = paid.reduce((s, x) => s + x.items.reduce((n, i) => n + i.qty, 0), 0);
  const cash = paid.filter((s) => s.paymentNote === "cash").reduce((s, x) => s + x.total, 0);
  const qris = revenue - cash;
  const unpaid = sales.filter((s) => s.status === "unpaid");
  const unpaidTotal = unpaid.reduce((t, s) => t + s.total, 0);

  const buckets =
    range === "today"
      ? Array.from({ length: 16 }, (_, i) => {
          const h = i + 7;
          return { label: `${String(h).padStart(2, "0")}`, long: `${String(h).padStart(2, "0")}:00–${String(h + 1).padStart(2, "0")}:00`, value: paid.filter((s) => new Date(s.createdAt).getHours() === h).reduce((t, x) => t + x.total, 0) };
        })
      : days.map((d) => {
          const date = new Date(d + "T12:00:00");
          return { label: date.toLocaleDateString("en-GB", { weekday: "short" }), long: date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }), value: paid.filter((s) => dayKey(s.createdAt) === d).reduce((t, x) => t + x.total, 0) };
        });

  const top = Object.values(
    paid.flatMap((s) => s.items).reduce<Record<string, { name: string; qty: number; total: number }>>((acc, i) => {
      const r = (acc[i.menuItemId] ??= { name: i.name, qty: 0, total: 0 });
      r.qty += i.qty;
      r.total += i.qty * i.price;
      return acc;
    }, {}),
  ).sort((a, b) => b.qty - a.qty).slice(0, 6);

  const low = ingredients.filter((i) => !i.deletedAt && isLow(i)).sort((a, b) => a.stock / (a.lowThreshold || 1) - b.stock / (b.lowThreshold || 1));

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader
        title="Summary"
        description="How the shop is doing, and what needs restocking."
        actions={<ButtonGroup value={range} onChange={setRange} items={[{ id: "today", label: "Today" }, { id: "week", label: "Last 7 days" }]} />}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile label="Sales" value={formatMoney(revenue)} />
        <Tile label="Orders" value={formatNumber(paid.length)} />
        <Tile label="Average order" value={paid.length ? formatMoney(Math.round(revenue / paid.length)) : "—"} />
        <Tile label="Items sold" value={formatNumber(itemsSold)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5 sm:p-6 xl:col-span-2">
          <h2 className="text-lg font-semibold text-primary">{range === "today" ? "Sales by hour" : "Sales by day"}</h2>
          <p className="text-sm text-tertiary">{range === "today" ? "Today, paid orders only" : "Last 7 days, paid orders only"}</p>
          <BarChart data={buckets} />
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-primary">Paid with</h2>
          <p className="text-sm text-tertiary">As recorded at checkout</p>
          <dl className="mt-5 flex flex-col gap-4">
            {[{ k: "Cash", v: cash }, { k: "QRIS", v: qris }].map(({ k, v }) => (
              <div key={k}>
                <div className="flex items-baseline justify-between">
                  <dt className="text-sm font-medium text-secondary">{k}</dt>
                  <dd className="text-md font-semibold text-primary">{formatMoney(v)}</dd>
                </div>
                <p className="text-sm text-tertiary">{revenue ? Math.round((v / revenue) * 100) : 0}% of sales</p>
              </div>
            ))}
          </dl>
          {unpaid.length > 0 && (
            <Link href="/orders" className="mt-4 flex items-center justify-between rounded-lg bg-warning-primary px-4 py-3 ring-1 ring-inset ring-utility-yellow-200">
              <span className="text-sm font-medium text-utility-yellow-700">{unpaid.length} unpaid order{unpaid.length === 1 ? "" : "s"}, not counted yet</span>
              <span className="text-sm font-semibold text-utility-yellow-700">{formatMoney(unpaidTotal)}</span>
            </Link>
          )}
          <div className="mt-auto pt-6 text-sm text-tertiary">
            Count cash at closing: you should have <span className="font-semibold text-primary">{formatMoney(cash)}</span> from {range === "today" ? "today’s" : "these"} sales.
          </div>
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-2">
          <h2 className="text-lg font-semibold text-primary">Best sellers</h2>
          <p className="text-sm text-tertiary">By number sold</p>
          {top.length === 0 ? (
            <p className="py-8 text-center text-sm text-tertiary">No sales yet.</p>
          ) : (
            <ol className="mt-5 flex flex-col gap-4">
              {top.map((t, i) => (
                <li key={t.name} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                  <span className="text-sm font-medium text-quaternary">{i + 1}</span>
                  <span className="truncate text-sm font-medium text-primary">{t.name}</span>
                  <span className="text-sm text-tertiary"><span className="font-semibold text-primary">{t.qty}</span> sold · {formatMoney(t.total)}</span>
                  <span />
                  <span className="col-span-2 h-2 overflow-hidden rounded-full bg-quaternary" aria-hidden>
                    <span className="block h-full rounded-full bg-brand-solid" style={{ width: `${(t.qty / top[0]!.qty) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-primary">Needs restocking</h2>
            <Link href="/stock" className="flex items-center gap-1 text-sm font-semibold text-brand-secondary hover:text-brand-secondary_hover">Stock <ChevronRight className="size-4" /></Link>
          </div>
          {low.length === 0 ? (
            <p className="mt-5 flex items-center gap-2 text-sm text-tertiary"><CheckCircle className="size-5 text-fg-success-primary" /> Everything is above its warning level.</p>
          ) : (
            <ul className="mt-4 divide-y divide-secondary">
              {low.slice(0, 6).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <AlertTriangle className={cx("size-4 shrink-0", i.stock <= 0 ? "text-fg-error-primary" : "text-fg-warning-primary")} aria-hidden />
                    <span className="truncate text-sm font-medium text-primary">{i.name}</span>
                  </div>
                  {i.stock <= 0 ? <Badge color="error">Out</Badge> : <Badge color="warning">{formatNumber(i.stock)} {i.unit}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </main>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-4 sm:p-6">
      <p className="text-sm font-medium text-tertiary">{label}</p>
      <p className="mt-2 truncate text-xl font-semibold text-primary sm:text-display-xs">{value}</p>
    </Card>
  );
}

/** Single-series column chart: one brand hue, 4px rounded tops on a shared baseline, recessive grid, hover tooltip, table for screen readers. */
function BarChart({ data }: { data: { label: string; long: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).reverse();
  const short = (v: number) => (v >= 1_000_000 ? `${+(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v));

  return (
    <div className="mt-6">
      <div className="relative flex h-60 gap-3">
        <div className="flex flex-col justify-between pb-6 text-right text-xs text-quaternary" aria-hidden>
          {ticks.map((t) => <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">{short(t)}</span>)}
        </div>
        <div className="relative flex-1">
          <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between" aria-hidden>
            {ticks.map((t) => <span key={t} className={cx("border-t", t === 0 ? "border-primary" : "border-dashed border-secondary")} />)}
          </div>
          <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-0.5" aria-hidden>
            {data.map((d, i) => (
              <div
                key={i}
                className="relative flex h-full flex-1 cursor-default items-end justify-center"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                <span
                  className={cx("w-full max-w-10 rounded-t-[4px] transition-colors", hover === i ? "bg-brand-solid_hover" : "bg-brand-solid", d.value === 0 && "bg-transparent")}
                  style={{ height: `${(d.value / top) * 100}%` }}
                />
                {hover === i && (
                  <span className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-y-0 whitespace-nowrap rounded-lg bg-primary-solid px-3 py-2 text-xs shadow-lg" style={{ bottom: `${(d.value / top) * 100}%` }}>
                    <span className="block font-semibold text-white">{formatMoney(d.value)}</span>
                    <span className="block text-white/70">{d.long}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex h-6 items-end gap-0.5" aria-hidden>
            {data.map((d, i) => (
              <span key={i} className={cx("flex-1 text-center text-xs text-quaternary", data.length > 10 && i % 2 === 1 && "max-sm:invisible")}>{d.label}</span>
            ))}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>Sales</caption>
        <thead><tr><th>Period</th><th>Sales</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.long}><td>{d.long}</td><td>{formatMoney(d.value)}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function niceStep(max: number) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

export default withSession(SummaryPage);
