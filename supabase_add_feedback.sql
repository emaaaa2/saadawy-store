-- Run this once in Supabase Dashboard → SQL Editor.
-- Messages from the suggestions and complaints form (/feedback), listed in Dashboard → الاقتراحات والشكاوي.
-- Each one is also emailed to the shop.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'suggestion' check (kind in ('suggestion', 'complaint', 'problem')),
  name text,
  phone text,
  message text not null,
  page text,                         -- the page the customer came from
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_at_idx on public.feedback (created_at desc);
create index if not exists feedback_new_idx on public.feedback (status) where status = 'new';

-- No policies: only the server (service role) can read or write it.
alter table public.feedback enable row level security;
