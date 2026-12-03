import { cx } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cx("flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-solid text-white shadow-xs-skeuomorphic", className)} aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
        <path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z" />
        <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M9 4.5c-.6.7-.6 1.8 0 2.5M12.5 4.5c-.6.7-.6 1.8 0 2.5" />
      </svg>
    </span>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      {!compact && <span className="text-md font-semibold text-primary">Bang Jaga</span>}
    </span>
  );
}
