"use client";
import { withSession } from "@/lib/with-session";
import { useState, type ReactNode } from "react";
import { RefreshCw01 } from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { useCurrentMember } from "@/lib/use-hydrated";
import { Button, ButtonGroup, Card, Input, Modal, PageHeader, Textarea } from "@/components/ui";
import { toast } from "@/components/toast";

function SettingsPage() {
  const { tenant, updateTenant, updateName, changePassword, theme, setTheme, resetDemo } = useStore();
  const [busy, setBusy] = useState<"password" | "reset" | null>(null);
  const me = useCurrentMember()!;
  const [shop, setShop] = useState({ name: tenant.name, address: tenant.address, receiptFooter: tenant.receiptFooter });
  const [name, setName] = useState(me.name);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [reset, setReset] = useState(false);

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader title="Settings" description="Your shop details, receipt and account." />

      <Section title="Shop" description="Shown at the top of receipts.">
        <Input label="Shop name" value={shop.name} onChange={(e) => setShop({ ...shop, name: e.target.value })} />
        <Input label="Address" value={shop.address} onChange={(e) => setShop({ ...shop, address: e.target.value })} />
        <Textarea label="Receipt footer" rows={2} value={shop.receiptFooter} onChange={(e) => setShop({ ...shop, receiptFooter: e.target.value })} hint="A short thank-you line, Wi-Fi password or social handle." />
        <Input label="Currency" value="Indonesian rupiah (IDR)" disabled hint="More currencies come later." />
        <Actions>
          <Button onClick={() => {
            if (!shop.name.trim()) return toast.error("Please enter a shop name.");
            updateTenant(shop);
            toast.success("Shop details saved");
          }}>Save shop details</Button>
        </Actions>
      </Section>

      <Section title="Your account" description={me.email}>
        <Input label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <Actions><Button color="secondary" onClick={() => { if (name.trim()) { updateName(name); toast.success("Name updated"); } }}>Save name</Button></Actions>
        <div className="grid gap-4 border-t border-secondary pt-5 sm:grid-cols-2">
          <Input label="Current password" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
          <Input label="New password" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} hint="At least 8 characters" error={pwError} />
        </div>
        <Actions>
          <Button color="secondary" disabled={busy === "password"} onClick={async () => {
            if (!pw.current) return setPwError("Please enter your current password.");
            if (pw.next.length < 8) return setPwError("New password must be at least 8 characters.");
            setBusy("password");
            const r = await changePassword(pw.current, pw.next);
            setBusy(null);
            if (!r.ok) return setPwError(r.error);
            setPw({ current: "", next: "" });
            setPwError(null);
            toast.success("Password changed");
          }}>{busy === "password" ? "Changing…" : "Change password"}</Button>
        </Actions>
      </Section>

      <Section title="Appearance" description="Applies to this device.">
        <ButtonGroup value={theme} onChange={setTheme} items={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} className="self-start" />
      </Section>

      <Section title="Demo data" description="Put the demo shop back to its starting sample, to start a user test fresh.">
        <Actions><Button color="secondary-destructive" iconLeading={RefreshCw01} onClick={() => setReset(true)}>Reset demo data</Button></Actions>
      </Section>

      <Modal
        open={reset}
        onClose={() => setReset(false)}
        icon={RefreshCw01}
        iconColor="error"
        size="sm"
        title="Reset demo data?"
        description="Menu, stock and orders go back to the starting sample for everyone using this shop. Team and shop details stay. You can’t undo this."
        footer={<><Button color="secondary" size="lg" onClick={() => setReset(false)}>Cancel</Button><Button color="destructive" size="lg" disabled={busy === "reset"} onClick={async () => {
          setBusy("reset");
          const r = await resetDemo();
          setBusy(null);
          setReset(false);
          if (r.ok) toast.success("Demo data reset"); else toast.error(r.error);
        }}>{busy === "reset" ? "Resetting…" : "Reset"}</Button></>}
      />
    </main>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
      <div>
        <h2 className="text-md font-semibold text-primary">{title}</h2>
        {description && <p className="mt-1 text-sm text-tertiary">{description}</p>}
      </div>
      <div className="flex max-w-160 flex-col gap-4">{children}</div>
    </Card>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex justify-end gap-3">{children}</div>;
}

export default withSession(SettingsPage);
