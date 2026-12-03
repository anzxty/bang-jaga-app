-- Demo shop for user testing: "Kedai Bang Jaga" with two logins (see DEMO_LOGIN in lib/seed.ts).
-- Test-only accounts. Run once on a fresh database after the migrations; `supabase db reset` runs it automatically.
do $$
declare
  v_tenant uuid;
  u record;
  v_id uuid;
begin
  insert into public.tenants (name, address, receipt_footer, is_demo)
  values ('Kedai Bang Jaga', 'Jl. Melati No. 12, Bandung', 'Thank you! See you again.', true)
  returning id into v_tenant;

  for u in select * from (values ('demo@bangjaga.test','Demo Owner', 1), ('sari@bangjaga.test','Sari Lestari', 2)) x(email, name, ord) order by ord loop
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('jaga-demo-2026', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('name', u.name), now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now());
    insert into public.members (id, tenant_id, name, email, created_at) values (v_id, v_tenant, u.name, u.email, now() + make_interval(secs => u.ord));
  end loop;

  perform private.seed_demo(v_tenant);
end $$;
