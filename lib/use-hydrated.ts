"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "./store";

const subscribe = (cb: () => void) => useStore.subscribe(cb);

/** True once we know who is logged in and their shop's data has loaded from Supabase. */
export function useHydrated() {
  const ready = useSyncExternalStore(subscribe, () => useStore.getState().loaded, () => false);
  useEffect(() => {
    if (!useStore.persist.hasHydrated()) void useStore.persist.rehydrate();
    void useStore.getState().init();
  }, []);
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return ready;
}

export function useCurrentMember() {
  return useStore((s) => s.members.find((m) => m.id === s.sessionMemberId) ?? null);
}
