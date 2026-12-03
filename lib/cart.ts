"use client";
import { create } from "zustand";
import type { CartLine } from "./types";

interface CartState {
  lines: CartLine[];
  customer: string;
  table: string;
  add(menuItemId: string): void;
  setQty(menuItemId: string, qty: number): void;
  setNote(menuItemId: string, note: string): void;
  setMeta(patch: Partial<Pick<CartState, "customer" | "table">>): void;
  clear(): void;
}

export const useCart = create<CartState>((set) => ({
  lines: [],
  customer: "",
  table: "",
  add: (id) =>
    set((s) => {
      const found = s.lines.find((l) => l.menuItemId === id);
      return {
        lines: found
          ? s.lines.map((l) => (l.menuItemId === id ? { ...l, qty: l.qty + 1 } : l))
          : [...s.lines, { menuItemId: id, qty: 1, note: "" }],
      };
    }),
  setQty: (id, qty) =>
    set((s) => ({
      lines: qty <= 0 ? s.lines.filter((l) => l.menuItemId !== id) : s.lines.map((l) => (l.menuItemId === id ? { ...l, qty } : l)),
    })),
  setNote: (id, note) => set((s) => ({ lines: s.lines.map((l) => (l.menuItemId === id ? { ...l, note } : l)) })),
  setMeta: (patch) => set(patch),
  clear: () => set({ lines: [], customer: "", table: "" }),
}));
