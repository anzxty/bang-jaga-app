"use client";
import { withSession } from "@/lib/with-session";
import { useState } from "react";
import { UserPlus01, Trash01, Users01 } from "@untitledui/icons";
import { useStore } from "@/lib/store";
import { MAX_MEMBERS } from "@/lib/seed";
import { formatDate } from "@/lib/format";
import { useCurrentMember } from "@/lib/use-hydrated";
import { Avatar, Badge, Button, Card, IconButton, Input, Modal, PageHeader } from "@/components/ui";
import { toast } from "@/components/toast";

function TeamPage() {
  const { members, removeMember } = useStore();
  const me = useCurrentMember();
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const full = members.length >= MAX_MEMBERS;
  const target = members.find((m) => m.id === removing);

  return (
    <main className="flex flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <PageHeader
        title="Team"
        description={`Everyone on the team can sell, edit the menu and update stock. Your plan includes up to ${MAX_MEMBERS} users.`}
        actions={<Button iconLeading={UserPlus01} onClick={() => setAdding(true)} disabled={full}>Add user</Button>}
      />

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-secondary px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-semibold text-primary">Users</h2>
            <p className="text-sm text-tertiary">{members.length} of {MAX_MEMBERS} used</p>
          </div>
          <div className="flex w-32 gap-1" aria-hidden>
            {Array.from({ length: MAX_MEMBERS }).map((_, i) => (
              <span key={i} className={i < members.length ? "h-2 flex-1 rounded-full bg-brand-solid" : "h-2 flex-1 rounded-full bg-quaternary"} />
            ))}
          </div>
        </div>
        <ul className="divide-y divide-secondary">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-4 py-4 sm:px-6">
              <Avatar name={m.name} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-sm font-semibold text-primary">
                  {m.name} {m.id === me?.id && <Badge color="brand">You</Badge>}
                </p>
                <p className="truncate text-sm text-tertiary">{m.email}</p>
              </div>
              <p className="hidden text-sm text-tertiary sm:block">Added {formatDate(m.createdAt)}</p>
              {m.id !== me?.id && <IconButton icon={Trash01} label={`Remove ${m.name}`} onClick={() => setRemoving(m.id)} />}
            </li>
          ))}
        </ul>
        {full && <p className="border-t border-secondary bg-secondary px-4 py-3 text-sm text-tertiary sm:px-6">You’ve reached {MAX_MEMBERS} users. Remove someone to add a new user.</p>}
      </Card>

      {adding && <AddUser onClose={() => setAdding(false)} />}

      <Modal
        open={!!target}
        onClose={() => setRemoving(null)}
        icon={Trash01}
        iconColor="error"
        size="sm"
        title={`Remove ${target?.name ?? ""}?`}
        description="They won’t be able to log in any more. Orders they took stay in your history."
        footer={
          <>
            <Button color="secondary" size="lg" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button color="destructive" size="lg" disabled={busy} onClick={async () => {
              setBusy(true);
              const r = await removeMember(target!.id);
              setBusy(false);
              if (!r.ok) toast.error(r.error); else toast.success(`${target!.name} removed`);
              setRemoving(null);
            }}>{busy ? "Removing…" : "Remove"}</Button>
          </>
        }
      />
    </main>
  );
}

function AddUser({ onClose }: { onClose: () => void }) {
  const addMember = useStore((s) => s.addMember);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const r = await addMember({ name, email, password });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast.success(`${r.value.name} can now log in`);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      icon={Users01}
      title="Add user"
      description="Share the email and temporary password with them. They can change the password in Settings."
      footer={<><Button color="secondary" size="lg" onClick={onClose}>Cancel</Button><Button size="lg" disabled={busy} onClick={save}>{busy ? "Adding…" : "Add user"}</Button></>}
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Input label="Name" placeholder="e.g. Budi" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" placeholder="budi@yourshop.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Temporary password" type="text" autoComplete="new-password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} error={error} />
        <button type="submit" className="sr-only">Add user</button>
      </form>
    </Modal>
  );
}

export default withSession(TeamPage);
