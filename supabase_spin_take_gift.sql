-- Run this once in Supabase Dashboard → SQL Editor (after supabase_add_spin_wheel.sql and
-- supabase_add_spin_winners.sql).
--
-- Saves a spin in one step: takes the gift off its count and (for a website spin) puts the winner
-- on the list. Spins that arrive together wait for each other here instead of colliding and
-- failing with "the wheel is busy". Used by server/utils/spinWheel.ts (takeSpinGift); until this is
-- run the site keeps saving spins the old way.

-- Row 1 is the store's wheel. Rows 900 and up are only for short tests of this function
-- (made and deleted by a test script); the site never reads them.
alter table spin_wheel drop constraint if exists spin_wheel_single_row;
alter table spin_wheel add constraint spin_wheel_single_row check (id = 1 or id >= 900);

-- p_segment: the segment's position on the wheel (0 = first); p_product: the product expected there.
-- p_force: give it even if its count is 0 (a gift code made for this exact gift).
-- p_winner: the winner to add to the top of the list (null = shop spin, no list entry), with
-- p_ticket as its pickup number.
-- Returns {"ok": true, "ticket": "..."} or {"ok": false, "reason": "gone" | "changed" | "ticket"}.
create or replace function public.spin_take_gift(
  p_segment int,
  p_product text,
  p_force boolean default false,
  p_winner jsonb default null,
  p_ticket text default null,
  p_wheel int default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  w spin_wheel%rowtype;
  seg jsonb;
  qty int;
  gave int;
  list jsonb;
begin
  -- Locks the wheel until this spin is saved: the next spin waits here (a few milliseconds).
  select * into w from spin_wheel where id = p_wheel for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'changed');
  end if;

  seg := w.segments -> p_segment;
  -- The dashboard changed the wheel since this spin started: the caller draws again.
  if seg is null or seg ->> 'productId' is distinct from p_product then
    return jsonb_build_object('ok', false, 'reason', 'changed');
  end if;

  qty := case when seg ->> 'quantity' ~ '^-?[0-9]+(\.[0-9]+)?$' then floor((seg ->> 'quantity')::numeric)::int end;
  gave := case when seg ->> 'given' ~ '^[0-9]+(\.[0-9]+)?$' then floor((seg ->> 'given')::numeric)::int else 0 end;
  if qty is not null and qty <= 0 and not p_force then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;

  seg := seg || jsonb_build_object('given', gave + 1);
  if qty is not null then
    seg := seg || jsonb_build_object('quantity', greatest(qty - 1, 0));
  end if;

  list := case when jsonb_typeof(w.winners) = 'array' then w.winners else '[]'::jsonb end;
  if p_winner is not null then
    if p_ticket is null or exists (select 1 from jsonb_array_elements(list) e where upper(e ->> 'id') = upper(p_ticket)) then
      return jsonb_build_object('ok', false, 'reason', 'ticket');
    end if;
    -- A spin the dashboard gave back replaces its earlier win that wasn't picked up; the newest
    -- 1000 winners are kept.
    select coalesce(jsonb_agg(e order by n), '[]'::jsonb) into list
    from jsonb_array_elements(jsonb_build_array(p_winner || jsonb_build_object('id', p_ticket)) || list) with ordinality as t(e, n)
    where n = 1 or not (
      coalesce(p_winner ->> 'codeId', '') <> ''
      and e ->> 'codeId' = p_winner ->> 'codeId'
      and coalesce(e -> 'received', 'false'::jsonb) <> 'true'::jsonb
    );
    select coalesce(jsonb_agg(e order by n), '[]'::jsonb) into list
    from jsonb_array_elements(list) with ordinality as t(e, n)
    where n <= 1000;
  end if;

  update spin_wheel
  set segments = jsonb_set(segments, array[p_segment::text], seg),
      winners = list,
      updated_at = now()
  where id = p_wheel;

  return jsonb_build_object('ok', true, 'ticket', coalesce(p_ticket, ''));
end;
$$;

-- Only the server (service role) may call it.
revoke execute on function public.spin_take_gift(int, text, boolean, jsonb, text, int) from public, anon, authenticated;
grant execute on function public.spin_take_gift(int, text, boolean, jsonb, text, int) to service_role;
