"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Mail01, Lock01, Eye, EyeOff, Key01 } from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { useCurrentMember, useHydrated } from "@/lib/use-hydrated";
import { DEMO_LOGIN } from "@/lib/seed";
import { Button, Input, Modal } from "@/components/ui";
import { LogoMark } from "@/components/logo";
import { CoffeeIcon, GlassIcon, BowlIcon, PackIcon } from "@/components/product";

export default function LoginPage() {
  const ready = useHydrated();
  const member = useCurrentMember();
  const login = useStore((s) => s.login);
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    if (ready && member) router.replace("/sell");
  }, [ready, member, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return setError("Please enter your email and password.");
    setBusy(true);
    const r = await login(email, password);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.replace("/sell");
  };

  return (
    <main className="grid min-h-dvh bg-primary lg:grid-cols-2">
      <section className="flex flex-col px-4 py-8 sm:px-8 lg:px-16">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <span className="text-md font-semibold text-primary">Bang Jaga</span>
        </div>

        <div className="mx-auto flex w-full max-w-90 flex-1 flex-col justify-center py-12">
          <h1 className="text-display-xs font-semibold text-primary sm:text-display-sm">Log in to your shop</h1>
          <p className="mt-2 text-md text-tertiary">Welcome back. Enter the account your shop owner gave you.</p>

          <form onSubmit={submit} className="mt-8 flex flex-col gap-5" noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@yourshop.com"
              icon={Mail01}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              inputSize="md"
            />
            <div className="relative">
              <Input
                label="Password"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                icon={Lock01}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={error}
                inputSize="md"
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
                className="absolute right-1.5 top-[31px] flex size-9 cursor-pointer items-center justify-center rounded-md text-fg-quaternary hover:text-fg-quaternary_hover"
              >
                {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>

            <div className="flex justify-end">
              <Button color="link" onClick={() => setForgot(true)}>Forgot password?</Button>
            </div>

            <Button type="submit" size="lg" disabled={busy || !ready}>{busy ? "Logging in…" : "Log in"}</Button>
            <Button
              color="secondary"
              size="lg"
              iconLeading={Key01}
              onClick={() => {
                setEmail(DEMO_LOGIN.email);
                setPassword(DEMO_LOGIN.password);
                setError(null);
              }}
            >
              Use demo account
            </Button>
          </form>
        </div>

        <p className="text-sm text-tertiary">Bang Jaga App</p>
      </section>

      <aside className="relative hidden overflow-hidden bg-brand-section lg:flex lg:flex-col lg:justify-end lg:p-16">
        <div className="absolute inset-0 grid grid-cols-4 gap-6 p-10 opacity-20" aria-hidden>
          {Array.from({ length: 16 }).map((_, i) => {
            const I = [CoffeeIcon, GlassIcon, BowlIcon, PackIcon][i % 4]!;
            return <I key={i} className="size-16 text-white" />;
          })}
        </div>
        <div className="relative max-w-120">
          <p className="text-display-sm font-semibold text-white">Sell faster. Know what’s left in the back.</p>
          <p className="mt-4 text-lg text-white/80">
            Take orders on a phone or tablet, and every coffee, plate and pack sold takes its ingredients out of stock for you.
          </p>
        </div>
      </aside>

      <Modal
        open={forgot}
        onClose={() => setForgot(false)}
        title="Reset your password"
        description="Ask a teammate to remove you and add you again from the Team page with a new temporary password. Reset by email comes later."
        icon={Key01}
        size="sm"
        footer={<Button onClick={() => setForgot(false)}>Got it</Button>}
      />
    </main>
  );
}
