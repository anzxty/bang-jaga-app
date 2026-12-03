-- Fills a demo shop with menu, stock and a week of sales. Wipes that shop's existing data first.
create function private.seed_demo(p_tenant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_users uuid[];
  v_owner uuid;
  d int; i int; n int; cnt int; v_lines int; v_hour int;
  v_at timestamptz; v_sale uuid; v_total int; v_cash boolean; v_status text;
  v_today_hour int := extract(hour from (now() at time zone 'Asia/Jakarta'))::int;
  r record;
begin
  select array_agg(id order by created_at) into v_users from public.members where tenant_id = p_tenant;
  v_owner := v_users[1];
  perform setseed(0.42);

  delete from public.stock_movements where tenant_id = p_tenant;
  delete from public.sale_items where tenant_id = p_tenant;
  delete from public.sales where tenant_id = p_tenant;
  delete from public.recipe_items where tenant_id = p_tenant;
  delete from public.menu_items where tenant_id = p_tenant;
  delete from public.ingredients where tenant_id = p_tenant;
  delete from public.categories where tenant_id = p_tenant;

  create temp table _c (key text primary key, id uuid default gen_random_uuid()) on commit drop;
  create temp table _i (key text primary key, id uuid default gen_random_uuid()) on commit drop;
  create temp table _m (key text primary key, id uuid default gen_random_uuid(), name text, price int) on commit drop;

  insert into _c (key) values ('coffee'),('non-coffee'),('food'),('others');
  insert into public.categories (id, tenant_id, name, kind, sort)
  select c.id, p_tenant, v.name, v.key, v.sort from (values
    ('coffee','Coffee',1),('non-coffee','Non-coffee',2),('food','Food',3),('others','Others',4)) v(key, name, sort)
  join _c c on c.key = v.key;

  create temp table _iv on commit drop as select * from (values
    ('beans','Espresso beans','g',2400,500), ('milk','Fresh milk','ml',6000,2000), ('oat','Oat milk','ml',0,1000),
    ('aren','Palm sugar syrup','ml',1500,300), ('syrup','Simple syrup','ml',1200,300), ('ice','Ice cubes','g',12000,3000),
    ('choco','Chocolate powder','g',900,200), ('matcha','Matcha powder','g',140,200), ('tea','Jasmine tea leaves','g',600,100),
    ('cup','Cup 16 oz','pcs',260,50), ('rice','Cooked rice','g',6000,1500), ('egg','Egg','pcs',36,10),
    ('chicken','Fried chicken','g',3000,750), ('noodle','Instant noodles','pack',40,10), ('bread','Bread slices','pcs',24,8),
    ('kretek','Kretek filter 16','pack',18,5), ('mild','Mild 16','pack',4,5), ('water','Mineral water 600 ml','pcs',48,12)
  ) v(key, name, unit, stock, low);
  insert into _i (key) select key from _iv;
  insert into public.ingredients (id, tenant_id, name, unit, stock, low_threshold)
  select i.id, p_tenant, v.name, v.unit, v.stock, v.low from _iv v join _i i on i.key = v.key;

  create temp table _mv on commit drop as select * from (values
    ('kopsus','coffee','Kopi susu gula aren',22000,'Iced milk coffee with palm sugar',false,'beans:18,milk:150,aren:25,ice:150,cup:1'),
    ('americano','coffee','Americano',18000,'Double shot over ice',false,'beans:18,ice:150,cup:1'),
    ('latte','coffee','Café latte',25000,'Hot or iced',false,'beans:18,milk:220,cup:1'),
    ('oatlatte','coffee','Oat latte',30000,'Latte with oat milk',false,'beans:18,oat:220,cup:1'),
    ('tubruk','coffee','Kopi tubruk',12000,'Traditional unfiltered coffee',false,'beans:15'),
    ('choco','non-coffee','Iced chocolate',22000,'',false,'choco:30,milk:200,ice:150,cup:1'),
    ('matcha','non-coffee','Matcha latte',28000,'',false,'matcha:5,milk:200,ice:150,cup:1'),
    ('esteh','non-coffee','Es teh manis',8000,'Sweet iced jasmine tea',false,'tea:5,syrup:25,ice:150,cup:1'),
    ('nasgor','food','Nasi goreng telur',25000,'Fried rice with fried egg',false,'rice:250,egg:1'),
    ('mie','food','Mie rebus telur',15000,'Noodle soup with egg',false,'noodle:1,egg:1'),
    ('roti','food','Roti bakar coklat',18000,'Toast with chocolate',false,'bread:2,choco:15'),
    ('geprek','food','Ayam geprek',28000,'Smashed chicken with sambal and rice',false,'rice:200,chicken:150'),
    ('kretek','others','Kretek filter 16',32000,'',true,'kretek:1'),
    ('mild','others','Mild 16',33000,'',true,'mild:1'),
    ('water','others','Mineral water 600 ml',6000,'',true,'water:1')
  ) v(key, cat, name, price, descr, single, recipe);
  insert into _m (key, name, price) select key, name, price from _mv;
  insert into public.menu_items (id, tenant_id, category_id, name, description, price, track_as_single_item)
  select m.id, p_tenant, c.id, v.name, v.descr, v.price, v.single from _mv v join _m m on m.key = v.key join _c c on c.key = v.cat;
  insert into public.recipe_items (menu_item_id, ingredient_id, tenant_id, qty)
  select m.id, i.id, p_tenant, split_part(part, ':', 2)::numeric
  from _mv v join _m m on m.key = v.key
  cross join lateral unnest(string_to_array(v.recipe, ',')) part
  join _i i on i.key = split_part(part, ':', 1);

  -- Opening stock, two days ago.
  insert into public.stock_movements (tenant_id, ingredient_id, delta, reason, note, created_by, created_at)
  select p_tenant, i.id, v.stock, 'restock', 'Opening stock', v_owner, now() - interval '2 days'
  from _iv v join _i i on i.key = v.key where v.stock > 0;

  -- A week of sales history (stock above is the "current" level, so history doesn't deduct it).
  create temp table _s (id uuid, at timestamptz, total int, cash boolean, status text, tbl text, by_user uuid) on commit drop;
  for d in reverse 6..0 loop
    cnt := case when d = 0 then 9 else 14 + floor(random() * 12)::int end;
    for i in 0..cnt - 1 loop
      v_hour := case when d = 0 then least(7 + i, greatest(v_today_hour, 7)) else 7 + floor(random() * 14)::int end;
      v_at := ((date_trunc('day', now() at time zone 'Asia/Jakarta') - make_interval(days => d))
        + make_interval(hours => v_hour, mins => floor(random() * 60)::int)) at time zone 'Asia/Jakarta';
      if v_at > now() then v_at := now() - make_interval(mins => cnt - i); end if;
      v_sale := gen_random_uuid();
      v_lines := 1 + floor(random() * 3)::int;
      insert into public.sale_items (sale_id, tenant_id, menu_item_id, position, name, price, qty)
      select v_sale, p_tenant, m.id, g, m.name, m.price, 1 + floor(random() * 2)::int
      from generate_series(1, v_lines) g
      cross join lateral (select * from _m where key <> 'oatlatte' and g > 0 order by random() limit 1) m;
      insert into _s values (v_sale, v_at, 0, random() > 0.45, case when random() > 0.97 then 'void' else 'paid' end,
        case when random() > 0.5 then (1 + floor(random() * 12)::int)::text else '' end,
        v_users[1 + floor(random() * array_length(v_users, 1))::int]);
    end loop;
  end loop;
  update _s set total = (select sum(price * qty) from public.sale_items where sale_id = _s.id);

  n := 0;
  for r in select * from _s order by at loop
    n := n + 1;
    insert into public.sales (id, tenant_id, number, total, payment_note, cash_received, table_label, status,
      paid_at, paid_by, created_by, created_at, voided_at, voided_by)
    values (r.id, p_tenant, n, r.total, case when r.cash then 'cash' else 'qris' end,
      case when r.cash then ceil(r.total / 50000.0)::int * 50000 end, r.tbl, r.status,
      case when r.status = 'paid' then r.at end, case when r.status = 'paid' then r.by_user end, r.by_user, r.at,
      case when r.status = 'void' then r.at end, case when r.status = 'void' then r.by_user end);
  end loop;
  update public.tenants set next_sale_number = n + 1 where id = p_tenant;

  -- Two regulars with an open tab today.
  update public.sales s set status = 'unpaid', payment_note = null, cash_received = null, paid_at = null, paid_by = null,
    customer = t.customer, table_label = t.tbl
  from (
    select x.id, (array['Pak Hendra','Mbak Rara'])[x.rn] as customer, (array['3',''])[x.rn] as tbl
    from (select id, row_number() over (order by created_at desc) rn from public.sales
          where tenant_id = p_tenant and status = 'paid'
            and (created_at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date) x
    where x.rn <= 2
  ) t where s.id = t.id;
end $$;
revoke execute on function private.seed_demo from public;

-- "Reset demo data" in Settings. Only works on demo shops.
create function public.reset_demo() returns void
language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid := private.tenant_id();
begin
  if not exists (select 1 from public.tenants where id = v_tenant and is_demo) then
    raise exception 'Only demo shops can be reset.';
  end if;
  perform private.seed_demo(v_tenant);
end $$;
revoke execute on function public.reset_demo from public, anon;
grant execute on function public.reset_demo to authenticated;
