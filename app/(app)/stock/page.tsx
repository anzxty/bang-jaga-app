"use client";
import { withSession } from "@/lib/with-session";
import { useState } from "react";
import { Plus, SearchLg, Edit05, Trash01, Cube01, ClockRewind, PackagePlus, AlertTriangle, XCircle, Package } from "@untitledui/icons";
import { useStore, isLow } from "@/lib/store";
import { formatDateTime, formatNumber } from "@/lib/format";
import type { Ingredient, MovementReason, Unit } from "@/lib/types";
import { Badge, Button, ButtonGroup, Card, EmptyState, IconButton, Input, Modal, PageHeader, Select, Tabs, cx, type Icon } from "@/components/ui";
import { toast } from "@/components/toast";

type Filter = "all" | "low" | "out";

function StockPage() {
  const { ingredients, menuItems } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [form, setForm] = useState<Ingredient | "new" | null>(null);
  const [adjusting, setAdjusting] = useState<Ingredient | null>(null);
  const [history, setHistory] = useState<Ingredient | null>(null);

  const live = ingredients.filter((i) => !i.deletedAt);
  const out = live.filter((i) => i.stock <= 0);
  const low = live.filter((i) => i.stock > 0 && isLow(i));
  const shown = (filter === "all" ? live : filter === "low" ? low : out).filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()));
  const usedIn = (id: string) => menuItems.filter((m) => !m.deletedAt && m.recipe.some((r) => r.ingredientId === id));

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader
        title="Stock"
        description="Ingredients and packaged goods. Sales take stock out automatically; restock here when deliveries arrive."
        actions={<Button iconLeading={Plus} onClick={() => setForm("new")}>Add ingredient</Button>}
      />

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Stat icon={Cube01} label="Items tracked" value={live.length} onClick={() => setFilter("all")} />
        <Stat icon={AlertTriangle} label="Running low" value={low.length} tone="warning" onClick={() => setFilter("low")} />
        <Stat icon={XCircle} label="Out of stock" value={out.length} tone="error" onClick={() => setFilter("out")} />
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <Tabs className="lg:flex-1" value={filter} onChange={setFilter} items={[{ id: "all", label: "All", count: live.length }, { id: "low", label: "Running low", count: low.length }, { id: "out", label: "Out of stock", count: out.length }]} />
        <Input icon={SearchLg} placeholder="Search stock" value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="lg:w-72" aria-label="Search stock" />
      </div>

      <Card className="overflow-hidden">
        {shown.length === 0 ? (
          <EmptyState icon={Cube01} title={filter === "all" && !q ? "No ingredients yet" : "Nothing here"} description={filter === "all" && !q ? "Add the ingredients your menu uses, like beans, milk and cups." : "No ingredients match this view."} />
        ) : (
          <ul className="divide-y divide-secondary">
            <li className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-4 bg-secondary px-6 py-3 text-xs font-medium text-quaternary lg:grid">
              <span>Ingredient</span><span>In stock</span><span>Status</span><span className="w-40 text-right">Actions</span>
            </li>
            {shown.map((i) => {
              const used = usedIn(i.id);
              const pct = i.lowThreshold > 0 ? Math.min(100, (i.stock / (i.lowThreshold * 3)) * 100) : 100;
              const status = i.stock <= 0 ? "out" : isLow(i) ? "low" : "ok";
              return (
                <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:px-6">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-primary">{i.name}</p>
                    <p className="truncate text-sm text-tertiary">{used.length ? `Used in ${used.length} item${used.length === 1 ? "" : "s"}` : "Not used in any recipe"}</p>
                  </div>
                  <div className="order-3 col-span-2 lg:order-none lg:col-span-1">
                    <p className="text-sm font-medium text-primary">{formatNumber(i.stock)} {i.unit}<span className="font-normal text-tertiary"> · low at {formatNumber(i.lowThreshold)}</span></p>
                    <div className="mt-1.5 h-2 w-full max-w-48 overflow-hidden rounded-full bg-quaternary" aria-hidden>
                      <div className={cx("h-full rounded-full", status === "out" ? "bg-error-solid" : status === "low" ? "bg-warning-solid" : "bg-success-solid")} style={{ width: `${Math.max(status === "out" ? 0 : 4, pct)}%` }} />
                    </div>
                  </div>
                  <div className="order-2 lg:order-none">
                    {status === "out" ? <Badge color="error" dot>Out of stock</Badge> : status === "low" ? <Badge color="warning" dot>Running low</Badge> : <Badge color="success" dot>In stock</Badge>}
                  </div>
                  <div className="order-4 col-span-2 flex items-center gap-1 lg:order-none lg:col-span-1 lg:w-40 lg:justify-end">
                    <Button color="secondary" size="sm" iconLeading={PackagePlus} onClick={() => setAdjusting(i)} className="mr-auto lg:mr-1">Update</Button>
                    <IconButton icon={ClockRewind} label={`History of ${i.name}`} onClick={() => setHistory(i)} />
                    <IconButton icon={Edit05} label={`Edit ${i.name}`} onClick={() => setForm(i)} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {form && <IngredientForm item={form === "new" ? null : form} onClose={() => setForm(null)} />}
      {adjusting && <AdjustModal item={adjusting} onClose={() => setAdjusting(null)} />}
      {history && <HistoryModal item={history} onClose={() => setHistory(null)} />}
    </main>
  );
}

function Stat({ icon: I, label, value, tone, onClick }: { icon: Icon; label: string; value: number; tone?: "warning" | "error"; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex cursor-pointer flex-col gap-3 rounded-xl bg-primary p-4 text-left shadow-xs ring-1 ring-secondary hover:shadow-md sm:p-5">
      <span className={cx("flex size-10 items-center justify-center rounded-lg ring-1 ring-inset", tone === "error" ? "bg-error-primary text-fg-error-primary ring-utility-red-200" : tone === "warning" ? "bg-warning-primary text-fg-warning-primary ring-utility-yellow-200" : "bg-primary text-fg-quaternary ring-secondary shadow-xs")}>
        <I className="size-5" aria-hidden />
      </span>
      <span>
        <span className="block text-sm font-medium text-tertiary">{label}</span>
        <span className="block text-display-xs font-semibold text-primary">{value}</span>
      </span>
    </button>
  );
}

function IngredientForm({ item, onClose }: { item: Ingredient | null; onClose: () => void }) {
  const { saveIngredient, deleteIngredient } = useStore();
  const [name, setName] = useState(item?.name ?? "");
  const [unit, setUnit] = useState<Unit>(item?.unit ?? "g");
  const [lowAt, setLowAt] = useState(item ? String(item.lowThreshold) : "");
  const [opening, setOpening] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const r = saveIngredient(item?.id ?? null, { name, unit, lowThreshold: Number(lowAt) || 0, openingStock: Number(opening) || 0 });
    if (!r.ok) return setError(r.error);
    toast.success(item ? "Changes saved" : `${r.value.name} added`);
    onClose();
  };
  const remove = () => {
    const r = deleteIngredient(item!.id);
    if (!r.ok) return setError(r.error);
    toast.success(`${item!.name} deleted`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      icon={Package}
      title={item ? "Edit ingredient" : "Add ingredient"}
      footer={
        <>
          {item && <Button color="secondary-destructive" size="lg" iconLeading={Trash01} className="sm:mr-auto" onClick={remove}>Delete</Button>}
          <Button color="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button size="lg" onClick={save}>{item ? "Save changes" : "Add ingredient"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input label="Name" placeholder="e.g. Fresh milk" value={name} onChange={(e) => setName(e.target.value)} error={error} />
        <div className="grid grid-cols-2 gap-4">
          <Select label="Unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
            <option value="g">Grams (g)</option>
            <option value="ml">Millilitres (ml)</option>
            <option value="pcs">Pieces (pcs)</option>
            <option value="pack">Packs</option>
          </Select>
          <Input label="Warn me below" inputMode="decimal" placeholder="0" value={lowAt} onChange={(e) => setLowAt(e.target.value.replace(/[^\d.]/g, ""))} hint={`In ${unit}`} />
        </div>
        {!item && <Input label="Opening stock" inputMode="decimal" placeholder="0" value={opening} onChange={(e) => setOpening(e.target.value.replace(/[^\d.]/g, ""))} hint={`How much you have now, in ${unit}`} />}
      </div>
    </Modal>
  );
}

type Mode = "restock" | "waste" | "count";
function AdjustModal({ item, onClose }: { item: Ingredient; onClose: () => void }) {
  const adjustStock = useStore((s) => s.adjustStock);
  const [mode, setMode] = useState<Mode>("restock");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const n = Number(qty) || 0;
  const after = mode === "restock" ? item.stock + n : mode === "waste" ? item.stock - n : n;

  const save = () => {
    if (!qty) return setError("Please enter a quantity.");
    const delta = after - item.stock;
    if (delta === 0) return onClose();
    const reason: MovementReason = mode === "restock" ? "restock" : mode === "waste" ? "waste" : "adjust";
    const r = adjustStock(item.id, delta, reason, note.trim() || { restock: "Restock", waste: "Waste", count: "Stock count" }[mode]);
    if (!r.ok) return setError(r.error);
    toast.success(`${item.name}: ${formatNumber(after)} ${item.unit} in stock`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      icon={PackagePlus}
      title={`Update ${item.name}`}
      description={`Now in stock: ${formatNumber(item.stock)} ${item.unit}`}
      footer={
        <>
          <Button color="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button size="lg" onClick={save}>Save</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ButtonGroup value={mode} onChange={(m) => { setMode(m); setError(null); }} className="w-full" items={[{ id: "restock", label: "Restock" }, { id: "waste", label: "Waste" }, { id: "count", label: "Stock count" }]} />
        <Input
          label={mode === "restock" ? "Amount received" : mode === "waste" ? "Amount wasted or spilled" : "Actual amount counted"}
          inputMode="decimal"
          placeholder="0"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))}
          error={error}
          hint={`In ${item.unit}`}
          inputSize="md"
          autoFocus
        />
        <Input label="Note" placeholder={mode === "restock" ? "Optional, e.g. supplier" : "Optional, e.g. reason"} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="flex items-center justify-between rounded-lg bg-secondary px-4 py-3">
          <span className="text-sm text-tertiary">Stock after update</span>
          <span className={cx("text-md font-semibold", after < 0 ? "text-error-primary" : "text-primary")}>{formatNumber(after)} {item.unit}</span>
        </div>
      </div>
    </Modal>
  );
}

const reasonLabel: Record<MovementReason, { label: string; color: "gray" | "brand" | "error" | "warning" | "success" }> = {
  sale: { label: "Sale", color: "brand" },
  void: { label: "Void", color: "gray" },
  restock: { label: "Restock", color: "success" },
  waste: { label: "Waste", color: "error" },
  adjust: { label: "Stock count", color: "warning" },
};

function HistoryModal({ item, onClose }: { item: Ingredient; onClose: () => void }) {
  const { stockMovements, members } = useStore();
  const rows = stockMovements.filter((m) => m.ingredientId === item.id).slice(-50).reverse();
  return (
    <Modal open onClose={onClose} icon={ClockRewind} title={`${item.name} history`} description="The last 50 changes to this item." footer={<Button size="lg" onClick={onClose}>Close</Button>}>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-tertiary">No changes recorded yet.</p>
      ) : (
        <ul className="divide-y divide-secondary">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge color={reasonLabel[r.reason].color}>{reasonLabel[r.reason].label}</Badge>
                  <span className="truncate text-sm text-secondary">{r.note}</span>
                </div>
                <p className="mt-1 text-xs text-tertiary">{formatDateTime(r.createdAt)} · {members.find((m) => m.id === r.createdBy)?.name ?? "Removed user"}</p>
              </div>
              <span className={cx("shrink-0 text-sm font-semibold", r.delta < 0 ? "text-error-primary" : "text-utility-green-700")}>
                {r.delta > 0 ? "+" : ""}{formatNumber(r.delta)} {item.unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default withSession(StockPage);
