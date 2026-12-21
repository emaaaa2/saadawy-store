-- Run this once in Supabase → SQL Editor.
-- Lets Dashboard → الشحن move a governorate from one delivery-fee group to another.
-- Nothing changes for customers until a governorate is moved there. Safe to run again.

alter table public.shipping_settings
  add column if not exists governorate_tiers jsonb not null default '{}'::jsonb;

-- Makes the API see the new column right away.
notify pgrst, 'reload schema';
