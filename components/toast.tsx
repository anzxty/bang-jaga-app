"use client";
import { create } from "zustand";
import { CheckCircle, AlertCircle, XClose } from "@untitledui/icons";
import { cx } from "./ui";

interface Toast { id: number; title: string; tone: "success" | "error" }
const useToasts = create<{ list: Toast[]; push(t: Omit<Toast, "id">): void; drop(id: number): void }>((set) => ({
  list: [],
  push: (t) => {
    const id = Date.now() + Math.random();
    set((s) => ({ list: [...s.list, { ...t, id }] }));
    setTimeout(() => set((s) => ({ list: s.list.filter((x) => x.id !== id) })), 3500);
  },
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));

export const toast = {
  success: (title: string) => useToasts.getState().push({ title, tone: "success" }),
  error: (title: string) => useToasts.getState().push({ title, tone: "error" }),
};

export function Toaster() {
  const { list, drop } = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:px-6" aria-live="polite">
      {list.map((t) => {
        const I = t.tone === "success" ? CheckCircle : AlertCircle;
        return (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-90 items-center gap-3 rounded-xl bg-primary p-3 shadow-lg ring-1 ring-secondary">
            <I className={cx("size-5 shrink-0", t.tone === "success" ? "text-fg-success-primary" : "text-fg-error-primary")} aria-hidden />
            <p className="flex-1 text-sm font-semibold text-primary">{t.title}</p>
            <button type="button" onClick={() => drop(t.id)} className="cursor-pointer rounded-md p-1 text-fg-quaternary hover:bg-primary_hover" aria-label="Dismiss">
              <XClose className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
