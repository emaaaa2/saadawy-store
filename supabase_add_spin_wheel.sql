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
