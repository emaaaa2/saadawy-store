-- =====================================================================================
-- Saadawy Store: full database setup for an EMPTY Supabase project.
-- Supabase Dashboard -> SQL Editor -> paste this whole file -> Run.
--
-- It creates the two base tables that were originally made by hand (products, orders) and the
-- product-images storage bucket, then runs every supabase_*.sql file of this repo in the order
-- they depend on each other. Safe to run again.
-- Generated from the supabase_*.sql files; if you change one of them, change it here too.
-- =====================================================================================

-- ---------- Base tables ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text,
  slug text not null unique,
  name text not null,
  description text,
  price numeric not null check (price > 0),
  sale_price numeric,
  category text not null default 'uncategorized',
  badge text,
  image text,
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now(),
  constraint products_sku_unique unique (sku)
);

create index if not exists products_category_idx on public.products (category);
create index if not exists products_created_at_idx on public.products (created_at desc);

-- The catalogue is public: shoppers' browsers may read products, but only the server writes them.
alter table public.products enable row level security;
drop policy if exists "Products are readable by everyone" on public.products;
create policy "Products are readable by everyone" on public.products for select using (true);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null,
  customer_name text not null,
  phone text not null,
  address text not null,
  payment_method text not null,
  items jsonb not null default '[]'::jsonb,
  total numeric not null default 0,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

-- ---------- Storage bucket for product and category photos ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- ---------- supabase_stock_functions.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Adds atomic, race-safe stock decrement/increment for order placement.
-- SECURITY DEFINER: lets the public storefront trigger this one narrow,
-- controlled stock update despite RLS blocking direct writes to `products`.

create or replace function decrement_stock(product_id uuid, qty int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_rows int;
begin
  update products
  set stock = stock - qty
  where id = product_id and stock >= qty;

  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;

create or replace function increment_stock(product_id uuid, qty int)
returns void
language sql
security definer
set search_path = public
as $$
  update products set stock = stock + qty where id = product_id;
$$;

-- ---------- supabase_add_product_details.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Adds optional "brand" and "usage_info" fields to products.
-- Both are nullable so existing products are unaffected until filled in.

alter table products add column if not exists brand text;
alter table products add column if not exists usage_info text;

-- ---------- supabase_add_product_images.sql ----------
alter table products add column if not exists images text[] not null default '{}';

-- ---------- supabase_add_product_translations.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- English versions of each product's name, description and usage info.
-- The existing columns keep the original (mostly Arabic) text; the store shows
-- the English version when a shopper switches to English, or the original if it's empty.

alter table public.products
  add column if not exists name_en text,
  add column if not exists description_en text,
  add column if not exists usage_info_en text;

-- ---------- supabase_add_subcategory.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Adds an optional "subcategory" field to products, used to break down
-- broad categories (like "accessories") into a dropdown of sub-types.
-- Nullable so existing products are unaffected until filled in.

alter table products add column if not exists subcategory text;

-- ---------- supabase_add_product_variants.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor (safe to run again).
-- Colours / shades under one product code: each one has its own stock, and the product's
-- `stock` becomes their total, kept up to date by the database itself.

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  name text not null,                 -- shown to customers, e.g. "أحمر 05"
  name_en text,                       -- English name (optional; falls back to `name`)
  color text,                         -- optional swatch colour, e.g. "#c0392b"
  image text,                         -- optional photo (one of the product's photos)
  stock integer not null default 0 check (stock >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists product_variants_product_idx on product_variants (product_id, position);

-- Only the server (service role) reads and writes colours, like the other store tables.
alter table product_variants enable row level security;

alter table products add column if not exists has_variants boolean not null default false;

-- products.stock = total of the product's colours. Done with differences (not by re-adding
-- everything), so two orders taking different colours at the same moment can't miscount.
-- The first colour added replaces the stock the product had before.
create or replace function sync_variant_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update products
    set stock = case when has_variants then stock + new.stock else new.stock end,
        has_variants = true
    where id = new.product_id;
  elsif tg_op = 'UPDATE' then
    if new.stock <> old.stock then
      update products set stock = stock + (new.stock - old.stock) where id = new.product_id;
    end if;
  elsif tg_op = 'DELETE' then
    update products p
    set stock = case when exists (select 1 from product_variants v where v.product_id = old.product_id)
                     then greatest(p.stock - old.stock, 0) else 0 end,
        has_variants = exists (select 1 from product_variants v where v.product_id = old.product_id)
    where p.id = old.product_id;
  end if;
  return null;
end;
$$;

drop trigger if exists product_variants_sync_stock on product_variants;
create trigger product_variants_sync_stock
  after insert or update of stock or delete on product_variants
  for each row execute function sync_variant_stock();

-- Taking / returning stock of one colour (orders, cancellations), race-safe like decrement_stock.
create or replace function decrement_variant_stock(variant_id uuid, qty int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_rows int;
begin
  update product_variants set stock = stock - qty where id = variant_id and stock >= qty;
  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;

create or replace function increment_variant_stock(variant_id uuid, qty int)
returns void
language sql
security definer
set search_path = public
as $$
  update product_variants set stock = stock + qty where id = variant_id;
$$;

-- A product with colours only changes stock through its colours, so its total stays right.
create or replace function decrement_stock(product_id uuid, qty int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  updated_rows int;
begin
  update products
  set stock = stock - qty
  where id = product_id and stock >= qty and not has_variants;

  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;

create or replace function increment_stock(product_id uuid, qty int)
returns void
language sql
security definer
set search_path = public
as $$
  update products set stock = stock + qty where id = product_id and not has_variants;
$$;

-- Only the server may call these (same as the other stock functions after supabase_lock_down_public_access.sql).
revoke execute on function decrement_variant_stock(uuid, int) from public, anon, authenticated;
revoke execute on function increment_variant_stock(uuid, int) from public, anon, authenticated;
grant execute on function decrement_variant_stock(uuid, int) to service_role;
grant execute on function increment_variant_stock(uuid, int) to service_role;
revoke execute on function sync_variant_stock() from public, anon, authenticated;

-- ---------- supabase_add_product_has_photo.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Marks products whose main photo file really exists in Storage, so the store
-- can list them before products that are still waiting for a photo.
-- It keeps itself up to date: saving a product's image re-checks it, and
-- uploading or deleting a file in the product-images bucket updates it too.

alter table public.products
  add column if not exists has_photo boolean not null default false;

-- ".../storage/v1/object/public/product-images/4133.webp" -> "4133.webp"
create or replace function public.product_image_object_name(url text)
returns text
language sql
immutable
as $$
  select substring(url from '/product-images/([^?#]+)')
$$;

-- One-time fill for existing products.
update public.products p
set has_photo = exists (
  select 1 from storage.objects o
  where o.bucket_id = 'product-images'
    and o.name = public.product_image_object_name(p.image)
);

-- Re-check whenever a product is added or its main image changes.
create or replace function public.products_set_has_photo()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
begin
  new.has_photo := exists (
    select 1 from storage.objects o
    where o.bucket_id = 'product-images'
      and o.name = public.product_image_object_name(new.image)
  );
  return new;
exception when others then
  return new; -- never block saving a product because of this check
end;
$$;

drop trigger if exists products_set_has_photo on public.products;
create trigger products_set_has_photo
  before insert or update of image on public.products
  for each row execute function public.products_set_has_photo();

-- Update products when a photo file is uploaded or deleted in Storage.
create or replace function public.storage_sync_product_has_photo()
returns trigger
language plpgsql
security definer
set search_path = public, storage
as $$
begin
  if tg_op = 'INSERT' and new.bucket_id = 'product-images' then
    update public.products set has_photo = true
    where not has_photo and public.product_image_object_name(image) = new.name;
  elsif tg_op = 'DELETE' and old.bucket_id = 'product-images' then
    update public.products set has_photo = false
    where has_photo and public.product_image_object_name(image) = old.name;
  end if;
  return null;
exception when others then
  return null; -- never block an upload because of this
end;
$$;

do $$
begin
  execute 'drop trigger if exists storage_sync_product_has_photo on storage.objects';
  execute 'create trigger storage_sync_product_has_photo
    after insert or delete on storage.objects
    for each row execute function public.storage_sync_product_has_photo()';
exception when insufficient_privilege then
  raise notice 'Storage trigger skipped (no permission). Photos uploaded from the dashboard still update automatically; after bulk uploads, run this file again.';
end;
$$;

create index if not exists products_has_photo_created_at_idx
  on public.products (has_photo desc, created_at desc);

-- ---------- supabase_add_reviews.sql ----------
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  location text,
  rating smallint not null check (rating >= 1 and rating <= 5),
  comment text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reviews_approved_created_at_idx
  on reviews (approved, created_at desc);

alter table reviews enable row level security;

-- ---------- supabase_add_reviews_product_id.sql ----------
alter table reviews
  add column if not exists product_id uuid references products(id) on delete cascade;

create index if not exists reviews_product_id_idx
  on reviews (product_id, approved, created_at desc);

-- ---------- supabase_add_coupons.sql ----------
create table if not exists coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric not null check (discount_value > 0),
  min_order_total numeric default 0,
  usage_limit integer,
  used_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists coupons_code_idx on coupons (code);

alter table coupons enable row level security;

-- ---------- supabase_add_orders_coupon.sql ----------
alter table orders
  add column if not exists coupon_code text,
  add column if not exists discount numeric not null default 0;

-- ---------- supabase_add_shipping.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Adds shipping fields to orders. Both nullable/defaulted so existing
-- orders are unaffected.

alter table orders add column if not exists governorate text;
alter table orders add column if not exists shipping_fee numeric not null default 0;

-- ---------- supabase_add_shipping_settings.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Stores the editable shipping fees so the admin can change them
-- without a code change. Single row (id = 1).

create table if not exists shipping_settings (
  id int primary key default 1,
  tier1_fee numeric not null default 50,
  tier2_fee numeric not null default 70,
  tier3_fee numeric not null default 100,
  free_shipping_threshold numeric not null default 500,
  constraint single_row check (id = 1)
);

insert into shipping_settings (id, tier1_fee, tier2_fee, tier3_fee, free_shipping_threshold)
values (1, 50, 70, 100, 500)
on conflict (id) do nothing;

alter table shipping_settings enable row level security;

-- ---------- supabase_add_customer_accounts.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Links orders to customer accounts. Nullable so guest checkout keeps working.

alter table orders
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists orders_user_id_created_at_idx
  on orders (user_id, created_at desc);

-- ---------- supabase_paymob_order_id.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Links each card order to the Paymob order created for it. The payment webhook only accepts a
-- payment whose Paymob order matches, so a real payment for one order can't be replayed to mark
-- another order as paid. Set by server/api/checkout/create-payment.post.ts.
alter table public.orders add column if not exists paymob_order_id text;

-- ---------- supabase_order_number_unique.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Two orders can never share an order number: tracking and the Paymob webhook look orders up by it.
-- (orders.post.ts picks another random number if this ever rejects one.)
create unique index if not exists orders_order_number_key on public.orders (order_number);

-- Speeds up finding card orders left unpaid (server/utils/unpaidOrders.ts).
create index if not exists orders_status_created_at_idx on public.orders (status, created_at);

-- ---------- supabase_add_newsletter_subscribers.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Table to actually store newsletter signups from the footer form.

create table if not exists newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

-- ---------- supabase_add_admin_users.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Admins added from the dashboard. The store owner stays in the ADMIN_EMAILS
-- environment variable so they can never be removed or locked out from here.

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  permissions text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Only the server (service role) reads or writes this table.
alter table admin_users enable row level security;

-- ---------- supabase_add_store_settings.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Store-wide settings the admin edits from Dashboard → Store settings
-- (WhatsApp numbers, payment details, social links, welcome popup). Single row (id = 1).

create table if not exists store_settings (
  id int primary key default 1,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint single_row check (id = 1)
);

insert into store_settings (id) values (1)
on conflict (id) do nothing;

-- Only the server (service role) reads or writes this table.
alter table store_settings enable row level security;

-- ---------- supabase_add_spin_wheel.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- The gift wheel (Dashboard → عجلة الهدايا): the wheel's settings and the gift codes customers
-- type on /spin to spin it once.

-- The wheel itself. Single row (id = 1).
-- segments: [{ "productId": "<uuid>", "weight": 1 }, ...] in wheel order. A weight of 0 shows
-- the product on the wheel but never lands on it.
create table if not exists spin_wheel (
  id int primary key default 1,
  enabled boolean not null default false,
  title_ar text not null default '',
  title_en text not null default '',
  segments jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint spin_wheel_single_row check (id = 1)
);

insert into spin_wheel (id) values (1)
on conflict (id) do nothing;

-- One code per customer. Each code spins once; the prize is saved on the code.
create table if not exists spin_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  customer_name text not null,
  phone text,
  -- When set, the wheel always lands on this product for this code.
  fixed_product_id uuid references products(id) on delete set null,
  active boolean not null default true,
  spun_at timestamptz,
  prize_product_id uuid references products(id) on delete set null,
  prize_name text,
  created_at timestamptz not null default now()
);

create index if not exists spin_codes_created_idx on spin_codes (created_at desc);

-- Only the server (service role) reads or writes these tables.
alter table spin_wheel enable row level security;
alter table spin_codes enable row level security;

-- ---------- supabase_add_spin_winners.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor (after supabase_add_spin_wheel.sql).
-- The winners list shown next to the wheel in shop mode (Dashboard → عجلة الهدايا → وضع المحل).
-- winners: [{ "id": "...", "name": "...", "prize": "...", "received": false }, ...]

alter table spin_wheel
  add column if not exists winners jsonb not null default '[]'::jsonb;

-- The names that already won (from the shop's list on 2026-12-03); only filled if the list is still empty.
update spin_wheel
set winners = '[{"id":"w001","name":"ساره ذكي","prize":"","received":false},{"id":"w002","name":"ملك أحمد","prize":"","received":false},{"id":"w003","name":"ندى عبد الواحد","prize":"","received":false},{"id":"w004","name":"جنى هاني","prize":"","received":false},{"id":"w005","name":"ندى جمعة","prize":"","received":false},{"id":"w006","name":"فراولة رياض","prize":"","received":false},{"id":"w007","name":"سجدة هاني","prize":"","received":false},{"id":"w008","name":"سما محمد","prize":"","received":false},{"id":"w009","name":"ابو كيان","prize":"","received":false},{"id":"w010","name":"ملك محمود رجب","prize":"","received":false},{"id":"w011","name":"منه صفوت","prize":"","received":false},{"id":"w012","name":"شريف ناجي","prize":"","received":false},{"id":"w013","name":"رودينا ناصر","prize":"","received":false},{"id":"w014","name":"منار جمعه","prize":"","received":false},{"id":"w015","name":"ايه محمد محمود","prize":"","received":false},{"id":"w016","name":"عبد الرحمن جاد","prize":"","received":false},{"id":"w017","name":"جون عماد","prize":"","received":false},{"id":"w018","name":"جاسمين رمضان","prize":"","received":false},{"id":"w019","name":"هايدي احمد","prize":"","received":false},{"id":"w020","name":"ايمي","prize":"","received":false},{"id":"w021","name":"زوم زوم","prize":"","received":false},{"id":"w022","name":"سماح توني","prize":"","received":false},{"id":"w023","name":"إسراء شوقي","prize":"","received":false},{"id":"w024","name":"دنيا خالد","prize":"","received":false},{"id":"w025","name":"شروق مصطفى","prize":"","received":false},{"id":"w026","name":"نهال زكريا","prize":"","received":false},{"id":"w027","name":"حنين سامح","prize":"","received":false},{"id":"w028","name":"دنيا عبد العزيز","prize":"","received":false},{"id":"w029","name":"ايمان أحمد","prize":"","received":false},{"id":"w030","name":"مدرار عيسى","prize":"","received":false},{"id":"w031","name":"رمضان طارق","prize":"","received":false},{"id":"r001","name":"نور محمد","prize":"","received":true},{"id":"r002","name":"جنات عصام","prize":"","received":true},{"id":"r003","name":"ام محمد","prize":"","received":true},{"id":"r004","name":"كارن عماد","prize":"","received":true},{"id":"r005","name":"مريم محمد صبحي","prize":"","received":true},{"id":"r006","name":"بسنت رضا","prize":"","received":true},{"id":"r007","name":"مريم محمود","prize":"","received":true},{"id":"r008","name":"محمود شافعي","prize":"","received":true},{"id":"r009","name":"عماد عبوده","prize":"","received":true}]'::jsonb
where id = 1 and winners = '[]'::jsonb;

-- ---------- supabase_admin_activity.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- A record of what every admin changes in the dashboard: who, when, and what it was before.
-- Deleted products are kept in full here, so they can be restored from the activity page.
-- Used by server/utils/activityLog.ts.

create table if not exists public.admin_activity (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  admin_email text not null,
  action text not null,     -- e.g. product.update, product.delete, order.status, coupon.update
  target text,              -- product SKU, order number, coupon code, email …
  details jsonb             -- what changed ({ column: [before, after] }) or the deleted row
);

create index if not exists admin_activity_created_at_idx on public.admin_activity (created_at desc);

-- No policies: only the server (service role) can read or write it.
alter table public.admin_activity enable row level security;

-- ---------- supabase_rate_limits.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- Counts requests per visitor (IP) and action, so a script can't flood the store with fake orders,
-- reviews or coupon guesses. Used by server/utils/rateLimit.ts.

create table if not exists public.rate_limits (
  key text primary key,          -- e.g. "order:10m:41.33.12.7"
  window_start timestamptz not null default now(),
  count int not null default 0
);

-- No policies: only the server (service role) can read or write it.
alter table public.rate_limits enable row level security;

-- Adds one hit and says whether it's still within `max_hits` for the current window.
-- One atomic statement, so requests arriving together can't slip past the limit.
create or replace function public.hit_rate_limit(hit_key text, max_hits int, window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  hits int;
begin
  insert into rate_limits as r (key, window_start, count)
  values (hit_key, now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => window_seconds) then now() else r.window_start end
  returning count into hits;

  -- Now and then, clear out old visitors so the table stays small.
  if random() < 0.01 then
    delete from rate_limits where window_start < now() - interval '2 days';
  end if;

  return hits <= max_hits;
end;
$$;

revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- ---------- supabase_lock_down_public_access.sql ----------
-- Run this once in Supabase Dashboard → SQL Editor.
-- The site reads/writes orders and newsletter subscribers only through the
-- server (service role, which bypasses RLS), so the public browser key needs
-- no access to them at all.

alter table orders enable row level security;
alter table newsletter_subscribers enable row level security;

do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in ('orders', 'newsletter_subscribers')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Stock functions are called only by the server. Without this, anyone could
-- call them directly and set every product to out of stock.
revoke execute on function decrement_stock(uuid, int) from public, anon, authenticated;
revoke execute on function increment_stock(uuid, int) from public, anon, authenticated;
grant execute on function decrement_stock(uuid, int) to service_role;
grant execute on function increment_stock(uuid, int) to service_role;

-- ---------- supabase_add_payment_proofs.sql ----------
alter table public.orders add column if not exists payment_proof text;          -- file path in the payment-proofs bucket
alter table public.orders add column if not exists payment_sender text;         -- the number / InstaPay name the money came from
alter table public.orders add column if not exists payment_proof_at timestamptz; -- when it was uploaded

-- Private bucket: screenshots can show the customer's balance and name, so they are never public.
-- Only the server (service role) reads and writes it; the dashboard gets short-lived links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 4194304, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- supabase_add_purchase_vouchers.sql ----------
-- Purchase vouchers (قسائم الشراء) issued by the shop system, usable once: at the shop or on the website.
-- Safe to run more than once.

-- The copy both sides check. The shop system adds the vouchers; it can't be reached from the internet,
-- so whoever changes a row here from 'active' first is the one who uses the voucher.
create table if not exists public.purchase_vouchers (
  code text primary key,                -- SV-XXXX-XXXX
  amount numeric not null check (amount > 0),
  expires_on date not null,             -- usable through this day (Cairo)
  status text not null default 'active' check (status in ('active', 'held', 'used', 'cancelled', 'expired')), -- held: a till is using it right now
  used_in text check (used_in in ('shop', 'website')),
  order_number text,                    -- the website order that used it
  invoice_number text,                  -- the shop invoice that used it
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- No policies: only the server (service role) can read or write it.
alter table public.purchase_vouchers enable row level security;
revoke all on public.purchase_vouchers from public, anon, authenticated;
grant select, insert, update, delete on public.purchase_vouchers to service_role;

-- orders.total is what the customer still pays, after the voucher.
alter table public.orders add column if not exists voucher_code text;
alter table public.orders add column if not exists voucher_amount numeric not null default 0;

-- Taking and giving back a voucher is part of saving the order itself, so there is never an order without
-- its voucher or a voucher lost to an order that failed. It covers every place that changes an order:
-- checkout, the dashboard, unpaid card orders, the payment webhook and the shop system.
create or replace function public.order_voucher()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  take boolean := false;
begin
  if tg_op = 'INSERT' then
    take := new.status <> 'cancelled';
  elsif tg_op = 'UPDATE' then
    take := old.status = 'cancelled' and new.status <> 'cancelled';
  end if;

  if take and new.voucher_code is not null then
    update purchase_vouchers
      set status = 'used', used_in = 'website', order_number = new.order_number, updated_at = now()
      where code = new.voucher_code and status = 'active' and amount >= new.voucher_amount
        and expires_on >= (now() at time zone 'Africa/Cairo')::date;
    if not found then
      raise exception 'voucher_unavailable';
    end if;
  end if;

  if (tg_op = 'UPDATE' and new.status = 'cancelled' and old.status <> 'cancelled')
     or (tg_op = 'DELETE' and old.status not in ('cancelled', 'delivered')) then
    update purchase_vouchers
      set status = 'active', used_in = null, order_number = null, updated_at = now()
      where code = old.voucher_code and status = 'used' and order_number = old.order_number;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke execute on function public.order_voucher() from public, anon, authenticated;

drop trigger if exists orders_voucher_new on public.orders;
drop trigger if exists orders_voucher_status on public.orders;
create trigger orders_voucher_new before insert or delete on public.orders
  for each row execute function public.order_voucher();
create trigger orders_voucher_status before update of status on public.orders
  for each row execute function public.order_voucher();


-- ---------- Done: make the API see the new tables right away ----------
notify pgrst, 'reload schema';
