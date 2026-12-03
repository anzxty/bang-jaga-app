// Adds or removes a shop user. Runs with the service role because creating and deleting
// login accounts needs admin rights; it only ever acts inside the caller's own shop.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_MEMBERS = 5;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => reply({ error }, status);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return fail("Method not allowed", 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: who } = await admin.auth.getUser(token);
  if (!who.user) return fail("Please log in again.", 401);

  const { data: me } = await admin.from("members").select("tenant_id").eq("id", who.user.id).single();
  if (!me) return fail("You're not part of a shop.", 403);
  const tenantId: string = me.tenant_id;

  let body: { action?: string; name?: string; email?: string; password?: string; id?: string };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request.");
  }

  if (body.action === "add") {
    const name = (body.name ?? "").trim();
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    if (!name) return fail("Please enter a name.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Please enter a valid email address.");
    if (password.length < 8) return fail("Temporary password must be at least 8 characters.");

    const { count } = await admin.from("members").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
    if ((count ?? 0) >= MAX_MEMBERS) return fail(`Your plan allows up to ${MAX_MEMBERS} users.`);

    const { data: created, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { name },
    });
    if (error || !created.user) {
      const taken = /already|registered|exists/i.test(error?.message ?? "");
      return fail(taken ? "This email already has an account." : "Couldn't create the account. Try again.");
    }
    const { data: member, error: insertError } = await admin
      .from("members")
      .insert({ id: created.user.id, tenant_id: tenantId, name, email })
      .select("id, name, email, created_at")
      .single();
    if (insertError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return fail(insertError.message.includes("5 users") ? `Your plan allows up to ${MAX_MEMBERS} users.` : "Couldn't add this user.");
    }
    return reply({ member });
  }

  if (body.action === "remove") {
    if (!body.id) return fail("Missing user.");
    if (body.id === who.user.id) return fail("You can't remove yourself.");
    const { data: target } = await admin.from("members").select("id").eq("id", body.id).eq("tenant_id", tenantId).maybeSingle();
    if (!target) return fail("User not found.", 404);
    const { error } = await admin.auth.admin.deleteUser(body.id);
    if (error) return fail("Couldn't remove this user.");
    return reply({ ok: true });
  }

  return fail("Unknown action.");
});
