-- Run this once in Supabase Dashboard → SQL Editor (the live database at db.saadawystore.com),
-- before publishing the website version that has the voucher box, and before switching vouchers on in the shop system.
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

notify pgrst, 'reload schema';
