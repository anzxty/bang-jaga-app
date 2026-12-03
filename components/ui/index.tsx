"use client";
// Base components following the Untitled UI design system (design/tokens.json).
import {
  forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type ComponentType, type InputHTMLAttributes,
  type ReactNode, type SelectHTMLAttributes, type SVGProps, type TextareaHTMLAttributes,
} from "react";
import { XClose, ChevronDown } from "@untitledui/icons";
import { initials } from "@/lib/format";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

/* ---------- Button ---------- */
type ButtonColor = "primary" | "secondary" | "tertiary" | "link" | "destructive" | "secondary-destructive";
type ButtonSize = "sm" | "md" | "lg" | "xl";

const btnSize: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1.5 gap-1 text-sm font-semibold",
  md: "px-3 py-2 gap-1 text-sm font-semibold",
  lg: "px-3.5 py-2.5 gap-1.5 text-sm font-semibold",
  xl: "px-4 py-2.5 gap-1.5 text-md font-semibold",
};
const btnColor: Record<ButtonColor, string> = {
  primary: "bg-brand-solid text-white shadow-xs-skeuomorphic hover:bg-brand-solid_hover [&_svg]:text-white/60",
  secondary: "bg-primary text-secondary shadow-xs-skeuomorphic ring-1 ring-inset ring-primary hover:bg-primary_hover hover:text-secondary_hover [&_svg]:text-fg-quaternary",
  tertiary: "text-tertiary hover:bg-primary_hover hover:text-tertiary_hover [&_svg]:text-fg-quaternary",
  link: "!p-0 text-brand-secondary hover:text-brand-secondary_hover rounded-sm",
  destructive: "bg-error-solid text-white shadow-xs-skeuomorphic hover:bg-error-solid_hover [&_svg]:text-white/60",
  "secondary-destructive": "bg-primary text-error-primary shadow-xs-skeuomorphic ring-1 ring-inset ring-error_subtle hover:bg-error-primary [&_svg]:text-fg-error-secondary",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: ButtonColor;
  size?: ButtonSize;
  iconLeading?: Icon;
  iconTrailing?: Icon;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { color = "primary", size = "md", iconLeading: L, iconTrailing: T, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg transition-colors duration-100",
        "disabled:cursor-not-allowed disabled:bg-tertiary disabled:text-fg-quaternary disabled:shadow-none disabled:ring-1 disabled:ring-secondary",
        btnSize[size], btnColor[color], className,
      )}
      {...rest}
    >
      {L && <L className="size-5 shrink-0" aria-hidden />}
      {children}
      {T && <T className="size-5 shrink-0" aria-hidden />}
    </button>
  );
});

export function IconButton({ icon: I, label, className, size = "md", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: Icon; label: string; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg text-fg-quaternary transition-colors hover:bg-primary_hover hover:text-fg-quaternary_hover disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "size-8" : "size-10",
        className,
      )}
      {...rest}
    >
      <I className="size-5" aria-hidden />
    </button>
  );
}

/* ---------- Field, Input, Textarea, Select ---------- */
export function Field({ label, hint, error, children, htmlFor, className }: { label?: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {label && <label htmlFor={htmlFor} className="text-sm font-medium text-secondary">{label}</label>}
      {children}
      {error ? <p className="text-sm text-error-primary">{error}</p> : hint ? <p className="text-sm text-tertiary">{hint}</p> : null}
    </div>
  );
}

const inputBase =
  "w-full rounded-lg bg-primary text-md text-primary shadow-xs ring-1 ring-inset ring-primary outline-none placeholder:text-placeholder focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:bg-secondary disabled:text-quaternary";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: ReactNode;
  error?: string | null;
  icon?: Icon;
  prefix?: string;
  inputSize?: "sm" | "md";
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, icon: I, prefix, inputSize = "sm", className, wrapperClassName, id, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid} className={wrapperClassName}>
      <div className="relative flex w-full items-center">
        {I && <I className="pointer-events-none absolute left-3 size-5 text-fg-quaternary" aria-hidden />}
        {prefix && <span className="pointer-events-none absolute left-3 text-md text-tertiary">{prefix}</span>}
        <input
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          className={cx(
            inputBase,
            inputSize === "sm" ? "py-2" : "py-2.5",
            I ? "pl-10 pr-3" : prefix ? "pl-10 pr-3" : "px-3",
            error && "ring-error_subtle focus:ring-error",
            className,
          )}
          {...rest}
        />
      </div>
    </Field>
  );
});

export function Textarea({ label, hint, error, className, id, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: ReactNode; error?: string | null }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid}>
      <textarea id={fid} className={cx(inputBase, "min-h-20 resize-y px-3 py-2", className)} {...rest} />
    </Field>
  );
}

export function Select({ label, hint, error, className, id, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: ReactNode; error?: string | null }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <Field label={label} hint={hint} error={error} htmlFor={fid}>
      <div className="relative">
        <select id={fid} className={cx(inputBase, "cursor-pointer appearance-none py-2 pl-3 pr-10", className)} {...rest}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-fg-quaternary" aria-hidden />
      </div>
    </Field>
  );
}

/* ---------- Badge ---------- */
type BadgeColor = "gray" | "brand" | "error" | "warning" | "success";
const badgeColor: Record<BadgeColor, string> = {
  gray: "bg-utility-neutral-50 text-utility-neutral-700 ring-utility-neutral-200",
  brand: "bg-utility-brand-50 text-utility-brand-700 ring-utility-brand-200",
  error: "bg-utility-red-50 text-utility-red-700 ring-utility-red-200",
  warning: "bg-utility-yellow-50 text-utility-yellow-700 ring-utility-yellow-200",
  success: "bg-utility-green-50 text-utility-green-700 ring-utility-green-200",
};
export function Badge({ color = "gray", dot, children, className }: { color?: BadgeColor; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", badgeColor[color], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/* ---------- Toggle & Checkbox ---------- */
export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={cx("inline-flex items-start gap-2", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cx(
          "mt-0.5 box-border flex h-5 w-9 shrink-0 rounded-full p-0.5 ring-[0.5px] ring-inset ring-secondary transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus-ring",
          checked ? "bg-brand-solid" : "bg-tertiary",
        )}
        aria-hidden
      >
        <span className={cx("size-4 rounded-full bg-fg-white shadow-sm transition-transform", checked && "translate-x-4")} />
      </span>
      {(label || hint) && (
        <span className="flex flex-col">
          {label && <span className="text-sm font-medium text-secondary">{label}</span>}
          {hint && <span className="text-sm text-tertiary">{hint}</span>}
        </span>
      )}
    </label>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-secondary">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="grid size-4 cursor-pointer appearance-none place-content-center rounded-sm bg-primary ring-1 ring-inset ring-primary checked:bg-brand-solid checked:ring-0 checked:after:block checked:after:h-1 checked:after:w-2 checked:after:-translate-y-px checked:after:-rotate-45 checked:after:border-b-[1.75px] checked:after:border-l-[1.75px] checked:after:border-white"
      />
      {label}
    </label>
  );
}

/* ---------- Tabs (underline, as in the order menu) ---------- */
export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[]; className?: string }) {
  return (
    <div role="tablist" className={cx("no-scrollbar flex gap-1 overflow-x-auto border-b border-secondary", className)}>
      {items.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(t.id)}
            className={cx(
              "-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold transition-colors",
              active ? "border-fg-brand-primary_alt text-brand-secondary" : "border-transparent text-quaternary hover:border-secondary hover:text-secondary",
            )}
          >
            {t.label}
            {t.count != null && (
              <span className={cx("rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", active ? "bg-utility-brand-50 text-utility-brand-700 ring-utility-brand-200" : "bg-utility-neutral-50 text-utility-neutral-700 ring-utility-neutral-200")}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Segmented button group (Untitled UI "button group"), a single choice among 2–4 options.
 * The selected segment uses the brand utility tint, which keeps contrast in light and dark.
 */
export function ButtonGroup<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; icon?: Icon }[]; className?: string }) {
  // Three or more segments tighten their padding on phones so labels like "Pay later" fit on one line.
  const dense = items.length > 2;
  return (
    <div className={cx("inline-flex overflow-hidden rounded-lg shadow-xs ring-1 ring-inset ring-primary", className)}>
      {items.map((it, i) => {
        const I = it.icon;
        const active = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(it.id)}
            className={cx(
              "flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap py-2 text-sm font-semibold transition-colors",
              dense ? "gap-1.5 px-2.5 sm:gap-2 sm:px-4" : "gap-2 px-4",
              i > 0 && "border-l border-primary",
              active
                ? "bg-utility-brand-50 text-utility-brand-700 shadow-[inset_0_0_0_1px_var(--utility-brand-200)]"
                : "bg-primary text-secondary hover:bg-primary_hover hover:text-secondary_hover",
            )}
          >
            {I && <I className={cx("size-5", active ? "text-fg-brand-primary" : "text-fg-quaternary")} aria-hidden />}
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Modal & Sheet ---------- */
export function Modal({ open, onClose, title, description, icon: I, iconColor = "brand", children, footer, size = "md" }: {
  open: boolean; onClose: () => void; title: string; description?: ReactNode; icon?: Icon; iconColor?: "brand" | "error" | "success" | "warning";
  children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg";
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-overlay/70 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-primary shadow-xl outline-none sm:rounded-2xl",
          size === "sm" ? "sm:max-w-100" : size === "md" ? "sm:max-w-120" : "sm:max-w-180",
        )}
      >
        <div className="flex items-start gap-4 px-4 pt-5 sm:px-6 sm:pt-6">
          {I && <FeaturedIcon icon={I} color={iconColor} />}
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-primary">{title}</h2>
            {description && <p className="mt-1 text-sm text-tertiary">{description}</p>}
          </div>
          <IconButton icon={XClose} label="Close" onClick={onClose} className="-mr-2 -mt-2" />
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-1 pt-5 sm:px-6">{children}</div>}
        {footer && <div className="flex flex-col-reverse gap-3 px-4 pb-4 pt-6 sm:flex-row sm:justify-end sm:px-6 sm:pb-6 [&>*]:w-full sm:[&>*]:w-auto">{footer}</div>}
      </div>
    </div>
  );
}

export function FeaturedIcon({ icon: I, color = "brand" }: { icon: Icon; color?: "brand" | "error" | "success" | "warning" | "gray" }) {
  const c = {
    brand: "bg-brand-secondary text-fg-brand-primary",
    error: "bg-error-secondary text-fg-error-primary",
    success: "bg-success-secondary text-fg-success-primary",
    warning: "bg-warning-secondary text-fg-warning-primary",
    gray: "bg-tertiary text-fg-quaternary",
  }[color];
  return (
    <span className={cx("flex size-12 shrink-0 items-center justify-center rounded-full", c)}>
      <I className="size-6" aria-hidden />
    </span>
  );
}

/* ---------- Avatar, Card, Empty state ---------- */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full bg-tertiary font-semibold text-quaternary ring-1 ring-inset ring-black/8",
        size === "sm" ? "size-8 text-xs" : size === "md" ? "size-10 text-sm" : "size-12 text-md",
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl bg-primary shadow-xs ring-1 ring-secondary", className)}>{children}</div>;
}

export function EmptyState({ icon, title, description, action }: { icon: Icon; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <FeaturedIcon icon={icon} color="gray" />
      <p className="mt-4 text-md font-semibold text-primary">{title}</p>
      {description && <p className="mt-1 max-w-88 text-sm text-tertiary">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-display-xs font-semibold text-primary">{title}</h1>
        {description && <p className="mt-1 text-md text-tertiary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </div>
  );
}
