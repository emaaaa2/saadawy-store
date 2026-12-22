-- Run this once in Supabase → SQL Editor.
-- Lets Dashboard → الشحن add new cities (Madinaty, El Shorouk…) with their own delivery fee.
-- Nothing changes for customers until a city is added there. Safe to run again.

alter table public.shipping_settings
  add column if not exists city_group jsonb;

-- Makes the API see the new column right away.
notify pgrst, 'reload schema';
