"use client";
import { useParams } from "next/navigation";
import { Printer } from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { useCurrentMember, useHydrated } from "@/lib/use-hydrated";
import { formatDateTime, formatMoney, orderNo } from "@/lib/format";
import { Button } from "@/components/ui";

export function ReceiptView() {
  const { id } = useParams<{ id: string }>();
  const ready = useHydrated();
  const member = useCurrentMember();
  const { sales, tenant, members } = useStore();
  const sale = sales.find((s) => s.id === id);

  if (!ready) return null;
  if (!member || !sale) return <p className="p-8 text-center text-tertiary">Receipt not found.</p>;

  const change = sale.cashReceived != null ? sale.cashReceived - sale.total : null;
  return (
    <main className="flex min-h-dvh flex-col items-center gap-6 bg-secondary px-4 py-8 print:bg-white print:p-0">
      <div className="no-print">
        <Button iconLeading={Printer} onClick={() => window.print()}>Print receipt</Button>
      </div>
      <article className="w-full max-w-80 bg-white p-6 font-mono text-xs leading-5 text-black shadow-md print:max-w-none print:p-0 print:shadow-none">
        <header className="text-center">
          <p className="text-sm font-bold">{tenant.name}</p>
          {tenant.address && <p>{tenant.address}</p>}
        </header>
        <hr className="my-3 border-dashed border-black" />
        <p>Order {orderNo(sale.number)}{sale.table ? ` · Table ${sale.table}` : ""}</p>
        <p>{formatDateTime(sale.createdAt)}</p>
        <p>Served by {members.find((m) => m.id === sale.createdBy)?.name ?? "-"}</p>
        {sale.customer && <p>Customer: {sale.customer}</p>}
        {sale.status === "void" && <p className="mt-2 text-center font-bold">*** VOID ***</p>}
        {sale.status === "unpaid" && <p className="mt-2 text-center font-bold">*** BILL · NOT YET PAID ***</p>}
        <hr className="my-3 border-dashed border-black" />
        {sale.items.map((i, n) => (
          <div key={n} className="mb-1">
            <p>{i.name}</p>
            <p className="flex justify-between"><span>{i.qty} x {formatMoney(i.price)}</span><span>{formatMoney(i.qty * i.price)}</span></p>
            {i.note && <p className="pl-2">- {i.note}</p>}
          </div>
        ))}
        <hr className="my-3 border-dashed border-black" />
        <p className="flex justify-between text-sm font-bold"><span>{sale.status === "unpaid" ? "AMOUNT DUE" : "TOTAL"}</span><span>{formatMoney(sale.total)}</span></p>
        {sale.paymentNote && <p className="flex justify-between"><span>Paid with</span><span>{sale.paymentNote === "cash" ? "Cash" : "QRIS"}</span></p>}
        {sale.cashReceived != null && <p className="flex justify-between"><span>Cash</span><span>{formatMoney(sale.cashReceived)}</span></p>}
        {change != null && <p className="flex justify-between"><span>Change</span><span>{formatMoney(change)}</span></p>}
        <hr className="my-3 border-dashed border-black" />
        <p className="text-center">{tenant.receiptFooter}</p>
      </article>
    </main>
  );
}
