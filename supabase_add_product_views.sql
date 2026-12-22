-- Run this once in Supabase Dashboard → SQL Editor.
-- Counts product views per day, for Dashboard → التقارير → "Viewed most, not bought".
-- Only totals are kept: nothing about who viewed.

create table if not exists public.product_views (
  product_id uuid not null references public.products(id) on delete cascade,
  day date not null,                -- Cairo day
  views int not null default 0,
  primary key (product_id, day)
);

create index if not exists product_views_day_idx on public.product_views (day);

-- No policies: only the server (service role) can read or write it.
alter table public.product_views enable row level security;

-- Adds one view for today. One atomic statement, so views arriving together all count.
-- An unknown product is ignored.
create or replace function public.record_product_view(p_product uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into product_views as v (product_id, day, views)
  select p.id, (now() at time zone 'Africa/Cairo')::date, 1
  from products p
  where p.id = p_product
  on conflict (product_id, day) do update set views = v.views + 1;
$$;

-- The most viewed products of the last p_days days that nobody ordered in the same days.
-- Cancelled orders and card orders that weren't paid don't count as bought (same as the reports).
-- Orders from before counting started are ignored, so views and orders cover the same days.
create or replace function public.viewed_not_bought(p_days int, p_limit int)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with period as (
    select greatest(
      (now() at time zone 'Africa/Cairo')::date - (greatest(p_days, 1) - 1),
      (select min(day) from product_views)
    ) as start_day
  ),
  bought as (
    select distinct item ->> 'id' as id
    from orders o
    cross join period
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(o.items::jsonb) = 'array' then o.items::jsonb else '[]'::jsonb end
    ) item
    where o.status not in ('cancelled', 'awaiting_payment')
      and (o.created_at at time zone 'Africa/Cairo')::date >= period.start_day
  ),
  viewed as (
    select v.product_id, sum(v.views)::int as views
    from product_views v
    cross join period
    where v.day >= period.start_day
      and not exists (select 1 from bought b where b.id = v.product_id::text)
    group by v.product_id
    order by sum(v.views) desc, v.product_id
    limit p_limit
  )
  select jsonb_build_object(
    'since', (select min(day) from product_views),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'name_en', p.name_en, 'image', p.image,
        'price', p.price, 'sale_price', p.sale_price, 'stock', p.stock, 'views', viewed.views
      ) order by viewed.views desc, p.id)
      from viewed join products p on p.id = viewed.product_id
    ), '[]'::jsonb)
  );
$$;

-- Only the server (service role) may call them.
revoke execute on function public.record_product_view(uuid) from public, anon, authenticated;
revoke execute on function public.viewed_not_bought(int, int) from public, anon, authenticated;
grant execute on function public.record_product_view(uuid) to service_role;
grant execute on function public.viewed_not_bought(int, int) to service_role;
