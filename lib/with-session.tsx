"use client";
import type { ComponentType } from "react";
import { useCurrentMember, useHydrated } from "./use-hydrated";

/**
 * Wraps a signed-in page so its body only runs in the browser, after the saved data
 * has loaded and someone is logged in. Until then it renders nothing, so the server
 * and the first client render match.
 */
export function withSession<P extends object>(Page: ComponentType<P>) {
  function SessionPage(props: P) {
    const ready = useHydrated();
    const member = useCurrentMember();
    if (!ready || !member) return null;
    return <Page {...props} />;
  }
  SessionPage.displayName = `withSession(${Page.displayName ?? Page.name})`;
  return SessionPage;
}
