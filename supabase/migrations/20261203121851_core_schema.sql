create schema if not exists private;

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'IDR',
  address text not null default '',
  receipt_footer text not null default '',
  is_demo boolean not null default false,
  next_sale_number integer not null default 1,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  email text not null,
  created_at timestamptz not null default now()
);
create index on public.members(tenant_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  kind text not null default 'others' check (kind in ('coffee','non-coffee','food','others')),
  sort integer not null default 0
);
create index on public.categories(tenant_id);

create table public.ingredients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  unit text not null check (unit in ('g','ml','pcs','pack')),
  stock numeric not null default 0,
  low_threshold numeric not null default 0,
  deleted_at timestamptz
);
create index on public.ingredients(tenant_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  image text,
  is_active boolean not null default true,
  track_as_single_item boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.menu_items(tenant_id);
create index on public.menu_items(category_id);

create table public.recipe_items (
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  qty numeric not null check (qty > 0),
  primary key (menu_item_id, ingredient_id)
);
create index on public.recipe_items(tenant_id);
create index on public.recipe_items(ingredient_id);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  number integer not null,
  total integer not null,
  payment_note text check (payment_note in ('cash','qris')),
  cash_received integer,
  customer text not null default '',
  table_label text not null default '',
  note text not null default '',
  status text not null check (status in ('paid','unpaid','void')),
  paid_at timestamptz,
  paid_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  unique (tenant_id, number)
);
create index on public.sales(tenant_id, created_at desc);
create index on public.sales(paid_by);
create index on public.sales(created_by);
create index on public.sales(voided_by);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  position integer not null default 0,
  name text not null,
  price integer not null,
  qty integer not null check (qty > 0),
  note text not null default ''
);
create index on public.sale_items(sale_id);
create index on public.sale_items(tenant_id);
create index on public.sale_items(menu_item_id);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  delta numeric not null,
  reason text not null check (reason in ('sale','void','restock','adjust','waste')),
  note text not null default '',
  sale_id uuid references public.sales(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.stock_movements(tenant_id, created_at desc);
create index on public.stock_movements(ingredient_id);
create index on public.stock_movements(sale_id);
create index on public.stock_movements(created_by);

-- The caller's shop. Security definer so policies can use it without recursing into members' RLS.
create function private.tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select tenant_id from public.members where id = (select auth.uid())
$$;
grant usage on schema private to authenticated;
grant execute on function private.tenant_id() to authenticated;

-- Hard limit: 5 users per shop.
create function private.enforce_member_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform 1 from public.tenants where id = new.tenant_id for update;
  if (select count(*) from public.members where tenant_id = new.tenant_id) >= 5 then
    raise exception 'member_limit' using message = 'Your plan allows up to 5 users.';
  end if;
  return new;
end $$;
create trigger members_limit before insert on public.members
for each row execute function private.enforce_member_limit();

-- RLS
alter table public.tenants enable row level security;
alter table public.members enable row level security;
alter table public.categories enable row level security;
alter table public.ingredients enable row level security;
alter table public.menu_items enable row level security;
alter table public.recipe_items enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.stock_movements enable row level security;

create policy "members read own shop" on public.tenants for select to authenticated using (id = (select private.tenant_id()));
create policy "members update own shop" on public.tenants for update to authenticated using (id = (select private.tenant_id())) with check (id = (select private.tenant_id()));

create policy "read teammates" on public.members for select to authenticated using (tenant_id = (select private.tenant_id()));
create policy "update own profile" on public.members for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "shop rows" on public.categories for all to authenticated using (tenant_id = (select private.tenant_id())) with check (tenant_id = (select private.tenant_id()));
create policy "shop rows" on public.ingredients for all to authenticated using (tenant_id = (select private.tenant_id())) with check (tenant_id = (select private.tenant_id()));
create policy "shop rows" on public.menu_items for all to authenticated using (tenant_id = (select private.tenant_id())) with check (tenant_id = (select private.tenant_id()));
create policy "shop rows" on public.recipe_items for all to authenticated using (tenant_id = (select private.tenant_id())) with check (tenant_id = (select private.tenant_id()));
-- Sales and stock history are read-only from the app; changes go through the functions below.
create policy "shop rows read" on public.sales for select to authenticated using (tenant_id = (select private.tenant_id()));
create policy "shop rows read" on public.sale_items for select to authenticated using (tenant_id = (select private.tenant_id()));
create policy "shop rows read" on public.stock_movements for select to authenticated using (tenant_id = (select private.tenant_id()));

-- Column-level limits on what the app may change directly.
revoke all on public.tenants, public.members, public.categories, public.ingredients, public.menu_items,
  public.recipe_items, public.sales, public.sale_items, public.stock_movements from anon, authenticated;
grant select on public.tenants, public.members, public.categories, public.ingredients, public.menu_items,
  public.recipe_items, public.sales, public.sale_items, public.stock_movements to authenticated;
grant update (name, address, receipt_footer) on public.tenants to authenticated;
grant update (name) on public.members to authenticated;
grant insert, update, delete on public.categories, public.menu_items, public.recipe_items to authenticated;
grant insert (id, tenant_id, name, unit, low_threshold), update (name, unit, low_threshold, deleted_at) on public.ingredients to authenticated;
