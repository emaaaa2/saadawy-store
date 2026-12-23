-- Run this once in Supabase Dashboard → SQL Editor.
-- The customer's notes on an order (checkout → "ملاحظات على الطلب"), e.g. the colour or scent they want.
-- Shown in Dashboard → الطلبات and in the new-order email.

alter table public.orders add column if not exists notes text;
