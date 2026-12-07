-- Run this once in Supabase Dashboard → SQL Editor (the live database at db.saadawystore.com).
-- Mobile wallet / InstaPay orders: the customer uploads the transfer screenshot and says which
-- number they sent from, so the dashboard can check the payment without WhatsApp.
-- Safe to run more than once.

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
