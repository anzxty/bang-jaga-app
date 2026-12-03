-- Sale as JSON in the app's shape.
create function private.sale_json(p_sale_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'number', s.number, 'total', s.total, 'paymentNote', s.payment_note,
    'cashReceived', s.cash_received, 'customer', s.customer, 'table', s.table_label, 'note', s.note,
    'status', s.status, 'paidAt', s.paid_at, 'paidBy', s.paid_by, 'createdBy', s.created_by,
    'createdAt', s.created_at, 'voidedAt', s.voided_at, 'voidedBy', s.voided_by,
    'items', coalesce((select jsonb_agg(jsonb_build_object('menuItemId', i.menu_item_id, 'name', i.name,
      'price', i.price, 'qty', i.qty, 'note', i.note) order by i.position)
      from public.sale_items i where i.sale_id = s.id), '[]'::jsonb))
  from public.sales s where s.id = p_sale_id
$$;

create function public.create_sale(
  p_id uuid, p_lines jsonb, p_payment text, p_cash integer, p_customer text, p_table text, p_note text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid := private.tenant_id();
  v_user uuid := auth.uid();
  v_number integer;
  v_total integer;
  v_later boolean := p_payment = 'later';
begin
  if v_tenant is null then raise exception 'Not signed in to a shop.'; end if;
  if p_payment not in ('cash','qris','later') then raise exception 'Unknown payment note.'; end if;

  create temp table _lines on commit drop as
    select (l->>'menuItemId')::uuid as menu_item_id, (l->>'qty')::int as qty, coalesce(trim(l->>'note'), '') as note,
           ord::int as position, m.name, m.price
    from jsonb_array_elements(p_lines) with ordinality as t(l, ord)
    join public.menu_items m on m.id = (l->>'menuItemId')::uuid and m.tenant_id = v_tenant
    where (l->>'qty')::int > 0;

  if not exists (select 1 from _lines) then raise exception 'Add at least one item.'; end if;
  if (select count(*) from _lines) <> (select count(*) from jsonb_array_elements(p_lines) l where (l->>'qty')::int > 0) then
    raise exception 'A menu item in this order no longer exists.';
  end if;
  if v_later and coalesce(trim(p_customer), '') = '' and coalesce(trim(p_table), '') = '' then
    raise exception 'Add a customer name or table so you can find this order when they pay.';
  end if;

  select sum(price * qty) into v_total from _lines;
  if p_payment = 'cash' and p_cash is not null and p_cash < v_total then
    raise exception 'Cash received is less than the total.';
  end if;

  update public.tenants set next_sale_number = next_sale_number + 1 where id = v_tenant
    returning next_sale_number - 1 into v_number;

  insert into public.sales (id, tenant_id, number, total, payment_note, cash_received, customer, table_label, note,
    status, paid_at, paid_by, created_by)
  values (p_id, v_tenant, v_number, v_total, case when v_later then null else p_payment end,
    case when p_payment = 'cash' then p_cash end, coalesce(trim(p_customer), ''), coalesce(trim(p_table), ''),
    coalesce(trim(p_note), ''), case when v_later then 'unpaid' else 'paid' end,
    case when v_later then null else now() end, case when v_later then null else v_user end, v_user);

  insert into public.sale_items (sale_id, tenant_id, menu_item_id, position, name, price, qty, note)
  select p_id, v_tenant, menu_item_id, position, name, price, qty, note from _lines;

  with usage as (
    select r.ingredient_id, sum(r.qty * l.qty) as q
    from _lines l join public.recipe_items r on r.menu_item_id = l.menu_item_id
    group by r.ingredient_id
  ), upd as (
    update public.ingredients i set stock = round(i.stock - u.q, 3) from usage u where i.id = u.ingredient_id
    returning i.id
  )
  insert into public.stock_movements (tenant_id, ingredient_id, delta, reason, note, sale_id, created_by)
  select v_tenant, ingredient_id, -q, 'sale', 'Order #' || lpad(v_number::text, 3, '0'), p_id, v_user from usage;

  return private.sale_json(p_id);
end $$;

create function public.record_payment(p_id uuid, p_payment text, p_cash integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sale public.sales;
begin
  select * into v_sale from public.sales where id = p_id and tenant_id = private.tenant_id() for update;
  if v_sale.id is null or v_sale.status <> 'unpaid' then raise exception 'This order isn’t waiting for payment.'; end if;
  if p_payment not in ('cash','qris') then raise exception 'Unknown payment note.'; end if;
  if p_payment = 'cash' and p_cash is not null and p_cash < v_sale.total then
    raise exception 'Cash received is less than the total.';
  end if;
  update public.sales set status = 'paid', payment_note = p_payment,
    cash_received = case when p_payment = 'cash' then p_cash end, paid_at = now(), paid_by = auth.uid()
  where id = p_id;
  return private.sale_json(p_id);
end $$;

create function public.void_sale(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_sale public.sales;
begin
  select * into v_sale from public.sales where id = p_id and tenant_id = private.tenant_id() for update;
  if v_sale.id is null or v_sale.status = 'void' then raise exception 'This order is already void.'; end if;
  update public.sales set status = 'void', voided_at = now(), voided_by = auth.uid() where id = p_id;

  -- Put back exactly what the sale took out.
  with taken as (
    select ingredient_id, -sum(delta) as q from public.stock_movements
    where sale_id = p_id and reason = 'sale' group by ingredient_id
  ), upd as (
    update public.ingredients i set stock = round(i.stock + t.q, 3) from taken t where i.id = t.ingredient_id
    returning i.id
  )
  insert into public.stock_movements (tenant_id, ingredient_id, delta, reason, note, sale_id, created_by)
  select v_sale.tenant_id, ingredient_id, q, 'void', 'Order #' || lpad(v_sale.number::text, 3, '0') || ' voided', p_id, auth.uid()
  from taken;
  return private.sale_json(p_id);
end $$;

create function public.adjust_stock(p_id uuid, p_ingredient uuid, p_delta numeric, p_reason text, p_note text)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare v_stock numeric;
begin
  if p_reason not in ('restock','adjust','waste') then raise exception 'Unknown reason.'; end if;
  if p_delta is null or p_delta = 0 then raise exception 'Please enter a quantity.'; end if;
  update public.ingredients set stock = round(stock + p_delta, 3)
  where id = p_ingredient and tenant_id = private.tenant_id()
  returning stock into v_stock;
  if v_stock is null then raise exception 'Ingredient not found.'; end if;
  insert into public.stock_movements (id, tenant_id, ingredient_id, delta, reason, note, created_by)
  values (p_id, private.tenant_id(), p_ingredient, round(p_delta, 3), p_reason, coalesce(p_note, ''), auth.uid());
  return v_stock;
end $$;

-- Save a menu item and its recipe in one go.
create function public.save_menu_item(p_item jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid := private.tenant_id();
  v_id uuid := (p_item->>'id')::uuid;
begin
  if v_tenant is null then raise exception 'Not signed in to a shop.'; end if;
  if not exists (select 1 from public.categories where id = (p_item->>'categoryId')::uuid and tenant_id = v_tenant) then
    raise exception 'Category not found.';
  end if;
  insert into public.menu_items as m (id, tenant_id, category_id, name, description, price, image, is_active,
    track_as_single_item, updated_at)
  values (v_id, v_tenant, (p_item->>'categoryId')::uuid, p_item->>'name', coalesce(p_item->>'description', ''),
    (p_item->>'price')::int, p_item->>'image', (p_item->>'isActive')::boolean,
    coalesce((p_item->>'trackAsSingleItem')::boolean, false), now())
  on conflict (id) do update set category_id = excluded.category_id, name = excluded.name,
    description = excluded.description, price = excluded.price, image = excluded.image,
    is_active = excluded.is_active, track_as_single_item = excluded.track_as_single_item, updated_at = now()
  where m.tenant_id = v_tenant;

  delete from public.recipe_items where menu_item_id = v_id and tenant_id = v_tenant;
  insert into public.recipe_items (menu_item_id, ingredient_id, tenant_id, qty)
  select v_id, (r->>'ingredientId')::uuid, v_tenant, sum((r->>'qty')::numeric)
  from jsonb_array_elements(coalesce(p_item->'recipe', '[]'::jsonb)) r
  join public.ingredients i on i.id = (r->>'ingredientId')::uuid and i.tenant_id = v_tenant
  where (r->>'qty')::numeric > 0
  group by (r->>'ingredientId')::uuid;
end $$;

revoke execute on function public.create_sale, public.record_payment, public.void_sale, public.adjust_stock,
  public.save_menu_item from public, anon;
grant execute on function public.create_sale, public.record_payment, public.void_sale, public.adjust_stock,
  public.save_menu_item to authenticated;
revoke execute on function private.sale_json from public;
