"use client";
import { withSession } from "@/lib/with-session";
import { useMemo, useRef, useState } from "react";
import { Plus, SearchLg, Edit05, Trash01, Tag01, ImagePlus, XClose, Grid01, AlertTriangle } from "@untitledui/icons";
import { useStore, servingsLeft, type MenuItemInput } from "@/lib/store";
import { formatMoney, formatNumber } from "@/lib/format";
import type { MenuItem, Unit } from "@/lib/types";
import {
  Badge, Button, Card, EmptyState, IconButton, Input, Modal, PageHeader, Select, Tabs, Textarea, Toggle, cx,
} from "@/components/ui";
import { ProductImage, compressImage } from "@/components/product";
import { toast } from "@/components/toast";

function MenuPage() {
  const { menuItems, categories, ingredients, toggleMenuItem, deleteMenuItem } = useStore();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<MenuItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const [catsOpen, setCatsOpen] = useState(false);

  const live = menuItems.filter((m) => !m.deletedAt);
  const catById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const shown = live.filter((m) => (tab === "all" || m.categoryId === tab) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader
        title="Menu"
        description="Add what you sell, set prices and pictures, and tell the app what each item uses from stock."
        actions={
          <>
            <Button color="secondary" iconLeading={Tag01} onClick={() => setCatsOpen(true)}>Categories</Button>
            <Button iconLeading={Plus} onClick={() => setEditing("new")}>Add menu item</Button>
          </>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <Tabs
          className="lg:flex-1"
          value={tab}
          onChange={setTab}
          items={[
            { id: "all", label: "All", count: live.length },
            ...[...categories].sort((a, b) => a.sort - b.sort).map((c) => ({ id: c.id, label: c.name, count: live.filter((m) => m.categoryId === c.id).length })),
          ]}
        />
        <Input icon={SearchLg} placeholder="Search menu" value={q} onChange={(e) => setQ(e.target.value)} wrapperClassName="lg:w-72" aria-label="Search menu" />
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState icon={Grid01} title={q ? "No menu items found" : "No menu items yet"} description={q ? `Nothing matches “${q}”.` : "Add your first item with a price and picture."} action={!q && <Button iconLeading={Plus} onClick={() => setEditing("new")}>Add menu item</Button>} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Table on tablet and desktop */}
          <table className="hidden w-full text-left lg:table">
            <thead className="border-b border-secondary bg-secondary text-xs font-medium text-quaternary">
              <tr>
                <th className="px-6 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 text-right font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Stock</th>
                <th className="whitespace-nowrap px-4 py-3 font-medium">On sale</th>
                <th className="w-24 px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-secondary">
              {shown.map((m) => {
                const cat = catById[m.categoryId];
                return (
                  <tr key={m.id} className="hover:bg-primary_hover">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <ProductImage src={m.image} name={m.name} kind={cat?.kind ?? "others"} className="size-12 shrink-0 rounded-lg ring-1 ring-secondary" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-primary">{m.name}</p>
                          <p className="truncate text-sm text-tertiary">{m.trackAsSingleItem ? "Packaged item" : `${m.recipe.length} ingredient${m.recipe.length === 1 ? "" : "s"}`}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><Badge>{cat?.name ?? "—"}</Badge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-medium text-primary">{formatMoney(m.price)}</td>
                    <td className="px-4 py-3"><StockBadge item={m} /></td>
                    <td className="px-4 py-3"><Toggle checked={m.isActive} onChange={() => toggleMenuItem(m.id)} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <IconButton icon={Edit05} label={`Edit ${m.name}`} onClick={() => setEditing(m)} />
                        <IconButton icon={Trash01} label={`Delete ${m.name}`} onClick={() => setDeleting(m)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* List on phones */}
          <ul className="divide-y divide-secondary lg:hidden">
            {shown.map((m) => {
              const cat = catById[m.categoryId];
              return (
                <li key={m.id} className="flex items-center gap-3 p-4">
                  <button type="button" onClick={() => setEditing(m)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
                    <ProductImage src={m.image} name={m.name} kind={cat?.kind ?? "others"} className="size-14 shrink-0 rounded-lg ring-1 ring-secondary" />
                    <div className="min-w-0 flex-1">
                      <p className={cx("truncate text-sm font-semibold", m.isActive ? "text-primary" : "text-quaternary")}>{m.name}</p>
                      <p className="text-sm text-tertiary">{formatMoney(m.price)} · {cat?.name}</p>
                      <div className="mt-1"><StockBadge item={m} /></div>
                    </div>
                  </button>
                  <Toggle checked={m.isActive} onChange={() => toggleMenuItem(m.id)} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {editing && <MenuForm item={editing === "new" ? null : editing} defaultCategory={tab !== "all" ? tab : categories[0]?.id ?? ""} onClose={() => setEditing(null)} onDelete={(m) => { setEditing(null); setDeleting(m); }} />}

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        icon={Trash01}
        iconColor="error"
        size="sm"
        title={`Delete ${deleting?.name ?? ""}?`}
        description="It disappears from the Sell screen and the menu. Past orders keep their record of it."
        footer={
          <>
            <Button color="secondary" size="lg" onClick={() => setDeleting(null)}>Cancel</Button>
            <Button color="destructive" size="lg" onClick={() => { deleteMenuItem(deleting!.id); toast.success(`${deleting!.name} deleted`); setDeleting(null); }}>Delete</Button>
          </>
        }
      />

      <CategoriesModal open={catsOpen} onClose={() => setCatsOpen(false)} />
    </main>
  );

  function StockBadge({ item }: { item: MenuItem }) {
    if (!item.recipe.length) return <Badge>Not tracked</Badge>;
    const left = servingsLeft(item, ingredients);
    if (left < 1) return <Badge color="error" dot>Out of stock</Badge>;
    if (left <= 5) return <Badge color="warning" dot>{left} left</Badge>;
    return <Badge color="success" dot>{left > 999 ? "999+" : left} left</Badge>;
  }
}

function MenuForm({ item, defaultCategory, onClose, onDelete }: { item: MenuItem | null; defaultCategory: string; onClose: () => void; onDelete: (m: MenuItem) => void }) {
  const { categories, ingredients, saveMenuItem } = useStore();
  const live = ingredients.filter((i) => !i.deletedAt);
  const linked = item?.trackAsSingleItem ? ingredients.find((i) => i.id === item.recipe[0]?.ingredientId) : undefined;

  const [f, setF] = useState<MenuItemInput>(() => ({
    name: item?.name ?? "",
    description: item?.description ?? "",
    categoryId: item?.categoryId ?? defaultCategory,
    price: item?.price ?? 0,
    image: item?.image ?? null,
    isActive: item?.isActive ?? true,
    trackAsSingleItem: item?.trackAsSingleItem ?? false,
    recipe: item && !item.trackAsSingleItem ? item.recipe.map((r) => ({ ...r })) : [],
    singleUnit: linked?.unit ?? "pcs",
    openingStock: 0,
  }));
  const [priceText, setPriceText] = useState(item ? String(item.price) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [imgError, setImgError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<MenuItemInput>) => setF((x) => ({ ...x, ...patch }));

  const pick = async (file?: File) => {
    if (!file) return;
    setImgError(null);
    try {
      set({ image: await compressImage(file) });
    } catch (e) {
      setImgError((e as Error).message);
    }
  };

  const preview = { ...(item ?? ({} as MenuItem)), recipe: f.recipe.filter((r) => r.ingredientId && r.qty > 0) } as MenuItem;
  const canMake = !f.trackAsSingleItem && preview.recipe.length ? servingsLeft(preview, ingredients) : null;

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = "Please enter a menu name.";
    if (!priceText || Number.isNaN(Number(priceText))) e.price = "Please enter a price.";
    if (!f.categoryId) e.category = "Please choose a category.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const r = saveMenuItem(item?.id ?? null, { ...f, price: Number(priceText) });
    if (!r.ok) return setErrors({ name: r.error });
    toast.success(item ? "Changes saved" : `${r.value.name} added to the menu`);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={item ? "Edit menu item" : "Add menu item"}
      description={item ? undefined : "It shows on the Sell screen as soon as you save."}
      footer={
        <>
          {item && <Button color="secondary-destructive" size="lg" iconLeading={Trash01} className="sm:mr-auto" onClick={() => onDelete(item)}>Delete</Button>}
          <Button color="secondary" size="lg" onClick={onClose}>Cancel</Button>
          <Button size="lg" onClick={save}>{item ? "Save changes" : "Add item"}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-5 sm:flex-row">
          {/* Picture */}
          <div className="flex flex-col gap-1.5 sm:w-48">
            <span className="text-sm font-medium text-secondary">Picture</span>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}
              className="relative aspect-video w-full overflow-hidden rounded-xl ring-1 ring-inset ring-secondary sm:aspect-square"
            >
              {f.image ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.image} alt="" className="size-full object-cover" />
                  <button type="button" onClick={() => set({ image: null })} aria-label="Remove picture" className="absolute right-2 top-2 flex size-8 cursor-pointer items-center justify-center rounded-lg bg-primary/90 text-fg-quaternary shadow-sm hover:text-fg-quaternary_hover">
                    <XClose className="size-4" />
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => fileRef.current?.click()} className="flex size-full cursor-pointer flex-col items-center justify-center gap-3 bg-secondary px-4 text-center hover:bg-secondary_hover">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-primary shadow-xs ring-1 ring-secondary"><ImagePlus className="size-5 text-fg-quaternary" /></span>
                  <span className="text-sm"><span className="font-semibold text-brand-secondary">Click to upload</span> <span className="text-tertiary">or drag and drop</span></span>
                  <span className="text-xs text-tertiary">JPG, PNG or WebP</span>
                </button>
              )}
            </div>
            {f.image && <Button color="link" size="sm" className="self-start" onClick={() => fileRef.current?.click()}>Change picture</Button>}
            {imgError && <p className="text-sm text-error-primary">{imgError}</p>}
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </div>

          <div className="flex flex-1 flex-col gap-4">
            <Input label="Name" placeholder="e.g. Kopi susu gula aren" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
            <div className="grid grid-cols-2 gap-4">
              <Select label="Category" value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value })} error={errors.category}>
                {[...categories].sort((a, b) => a.sort - b.sort).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
              <Input label="Price" prefix="Rp" inputMode="numeric" placeholder="0" value={priceText ? Number(priceText).toLocaleString("id-ID") : ""} onChange={(e) => setPriceText(e.target.value.replace(/\D/g, ""))} error={errors.price} />
            </div>
            <Textarea label="Description" placeholder="Optional, shown to staff" rows={2} value={f.description} onChange={(e) => set({ description: e.target.value })} />
            <Toggle checked={f.isActive} onChange={(v) => set({ isActive: v })} label="On sale" hint="Turn off to hide it from the Sell screen without deleting it." />
          </div>
        </div>

        <div className="border-t border-secondary pt-5">
        {f.trackAsSingleItem ? (
          <div className="grid grid-cols-2 gap-4">
            <Select label="Counted in" value={f.singleUnit} onChange={(e) => set({ singleUnit: e.target.value as Unit })}>
              <option value="pcs">Pieces (pcs)</option>
              <option value="pack">Packs</option>
            </Select>
            {linked ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-secondary">In stock</span>
                <p className="py-2 text-md font-semibold text-primary">{formatNumber(linked.stock)} {linked.unit}</p>
                <p className="text-sm text-tertiary">Restock it on the Stock page.</p>
              </div>
            ) : (
              <Input label="Opening stock" inputMode="numeric" placeholder="0" value={f.openingStock ? String(f.openingStock) : ""} onChange={(e) => set({ openingStock: Number(e.target.value.replace(/\D/g, "")) || 0 })} />
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-primary">Recipe</h3>
                <p className="text-sm text-tertiary">What one serving uses. Each sale takes these out of stock.</p>
              </div>
              {canMake != null && <Badge color={canMake < 1 ? "error" : canMake <= 5 ? "warning" : "success"}>Can make {canMake > 999 ? "999+" : canMake}</Badge>}
            </div>
            {live.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg bg-secondary px-4 py-3 text-sm text-tertiary">
                <AlertTriangle className="size-4 text-fg-warning-primary" /> Add ingredients on the Stock page first.
              </p>
            ) : (
              <>
                {f.recipe.map((r, idx) => {
                  const ing = ingredients.find((i) => i.id === r.ingredientId);
                  return (
                    <div key={idx} className="flex items-end gap-2">
                      <Select
                        aria-label="Ingredient"
                        value={r.ingredientId}
                        onChange={(e) => set({ recipe: f.recipe.map((x, i) => (i === idx ? { ...x, ingredientId: e.target.value } : x)) })}
                      >
                        <option value="">Choose ingredient</option>
                        {live.map((i) => (
                          <option key={i.id} value={i.id} disabled={f.recipe.some((x, j) => j !== idx && x.ingredientId === i.id)}>{i.name}</option>
                        ))}
                      </Select>
                      <div className="relative w-32 shrink-0">
                        <Input
                          aria-label="Quantity per serving"
                          inputMode="decimal"
                          placeholder="0"
                          value={r.qty ? String(r.qty) : ""}
                          onChange={(e) => set({ recipe: f.recipe.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value.replace(",", ".")) || 0 } : x)) })}
                          className="pr-12"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-tertiary">{ing?.unit ?? ""}</span>
                      </div>
                      <IconButton icon={Trash01} label="Remove ingredient" onClick={() => set({ recipe: f.recipe.filter((_, i) => i !== idx) })} />
                    </div>
                  );
                })}
                <Button color="secondary" size="sm" iconLeading={Plus} className="self-start" onClick={() => set({ recipe: [...f.recipe, { ingredientId: "", qty: 0 }] })}>
                  Add ingredient
                </Button>
              </>
            )}
          </div>
        )}
        </div>
      </div>
    </Modal>
  );
}

function CategoriesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { categories, menuItems, addCategory, renameCategory, deleteCategory } = useStore();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const r = addCategory(name);
    if (!r.ok) return setError(r.error);
    setName("");
    setError(null);
  };
  return (
    <Modal open={open} onClose={onClose} icon={Tag01} title="Categories" description="Group your menu into tabs on the Sell screen." footer={<Button size="lg" onClick={onClose}>Done</Button>}>
      <ul className="flex flex-col gap-2">
        {[...categories].sort((a, b) => a.sort - b.sort).map((c) => {
          const n = menuItems.filter((m) => m.categoryId === c.id && !m.deletedAt).length;
          return (
            <li key={c.id} className="flex items-center gap-2">
              <Input aria-label="Category name" defaultValue={c.name} onBlur={(e) => renameCategory(c.id, e.target.value)} wrapperClassName="flex-1" />
              <span className="w-16 shrink-0 text-right text-sm text-tertiary">{n} item{n === 1 ? "" : "s"}</span>
              <IconButton
                icon={Trash01}
                label={`Delete ${c.name}`}
                onClick={() => {
                  const r = deleteCategory(c.id);
                  if (!r.ok) toast.error(r.error);
                }}
              />
            </li>
          );
        })}
      </ul>
      <form className="mt-4 flex items-start gap-2 border-t border-secondary pt-4" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Input aria-label="New category" placeholder="New category, e.g. Snacks" value={name} onChange={(e) => setName(e.target.value)} error={error} wrapperClassName="flex-1" />
        <Button type="submit" color="secondary" iconLeading={Plus} className="mt-px">Add</Button>
      </form>
    </Modal>
  );
}

export default withSession(MenuPage);
