"use client";
import { Bank, QrCode02, ClockRewind } from "@untitledui/icons";
import { formatMoney } from "@/lib/format";
import type { PaymentNote, Sale } from "@/lib/types";
import { Badge, Button, ButtonGroup, Input, cx } from "./ui";

export type PayChoice = PaymentNote | "later";

export const parseCash = (cash: string) => (cash ? Number(cash.replace(/\D/g, "")) : null);

/** Payment method picker plus cash-and-change entry. Shared by checkout and "Record payment". */
export function PaymentFields({ total, pay, onPay, cash, onCash, allowLater = false }: {
  total: number; pay: PayChoice; onPay: (p: PayChoice) => void; cash: string; onCash: (v: string) => void; allowLater?: boolean;
}) {
  const received = parseCash(cash);
  const change = received != null ? received - total : null;
  const quick = Array.from(new Set([total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000]))
    .filter((v) => v > 0)
    .slice(0, 4);

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-secondary">{allowLater ? "Payment" : "Paid with"}</span>
        <ButtonGroup
          value={pay}
          onChange={onPay}
          className="w-full"
          items={[
            { id: "cash", label: "Cash", icon: Bank },
            { id: "qris", label: "QRIS", icon: QrCode02 },
            ...(allowLater ? [{ id: "later" as const, label: "Pay later", icon: ClockRewind }] : []),
          ]}
        />
      </div>
      {pay === "cash" && (
        <div className="flex flex-col gap-3">
          <Input
            label="Cash received"
            prefix="Rp"
            inputMode="numeric"
            placeholder="0"
            value={received != null ? received.toLocaleString("id-ID") : ""}
            onChange={(e) => onCash(e.target.value)}
            hint="Optional. Enter it to work out change."
            inputSize="md"
          />
          <div className="flex flex-wrap gap-2">
            {quick.map((v) => (
              <Button key={v} color="secondary" size="sm" onClick={() => onCash(String(v))}>{v === total ? "Exact" : formatMoney(v)}</Button>
            ))}
          </div>
          {change != null && (
            <div className={cx("flex items-center justify-between rounded-lg px-4 py-3", change < 0 ? "bg-error-primary" : "bg-success-primary")}>
              <span className={cx("text-sm font-medium", change < 0 ? "text-error-primary" : "text-utility-green-700")}>{change < 0 ? "Still owed" : "Change"}</span>
              <span className={cx("text-lg font-semibold", change < 0 ? "text-error-primary" : "text-utility-green-700")}>{formatMoney(Math.abs(change))}</span>
            </div>
          )}
        </div>
      )}
      {pay === "qris" && (
        <p className="rounded-lg bg-secondary px-4 py-3 text-sm text-tertiary">Check the payment arrived in your QRIS app first.</p>
      )}
    </>
  );
}

/** One badge for an order's state: Void, Unpaid, or how it was paid. */
export function SaleBadge({ sale }: { sale: Pick<Sale, "status" | "paymentNote"> }) {
  if (sale.status === "void") return <Badge color="error">Void</Badge>;
  if (sale.status === "unpaid") return <Badge color="warning" dot>Unpaid</Badge>;
  return <Badge color={sale.paymentNote === "cash" ? "success" : "brand"}>{sale.paymentNote === "cash" ? "Cash" : "QRIS"}</Badge>;
}

/** True when the cash entered doesn't cover the total. */
export const cashShort = (pay: PayChoice, cash: string, total: number) => {
  const r = parseCash(cash);
  return pay === "cash" && r != null && r < total;
};
