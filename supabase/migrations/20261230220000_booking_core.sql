-- SuperTaxi booking core: request first, then pay.
--
-- Access rule: the browser never talks to these tables. Row Level Security is
-- on everywhere with no policies, and nothing is granted to anon or
-- authenticated. The website's server calls the functions below with the
-- secret key, and each staff function checks the person's role again.

create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

create type public.staff_role as enum ('dispatcher', 'admin');
create type public.booking_status as enum (
  'requested', 'awaiting_payment', 'confirmed', 'assigned', 'in_progress',
  'completed', 'declined', 'expired', 'cancelled'
);

-- ---------------------------------------------------------------- tables

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.staff_role not null,
  created_at timestamptz not null default now()
);

create table public.settings (
  only_row boolean primary key default true check (only_row),
  -- Time kept free before and after each journey, for travel and cleaning.
  buffer_minutes integer not null default 60 check (buffer_minutes between 0 and 720)
);
insert into public.settings default values;

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 100),
  category text not null check (category in ('supercars', 'luxury-suvs', 'luxury-saloons')),
  passengers integer not null check (passengers between 1 and 8), -- after the driver
  cases integer not null check (cases between 0 and 12),
  licence_number text check (length(licence_number) <= 50),
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  request_key uuid not null unique, -- the same form sent twice makes one booking
  status public.booking_status not null default 'requested',
  journey_type text not null check (journey_type in ('one-way', 'airport', 'corporate', 'wedding', 'occasion', 'hourly', 'long-distance')),
  pickup text not null check (length(pickup) between 3 and 200),
  stops text[] not null default '{}' check (cardinality(stops) <= 3),
  destination text check (length(destination) <= 200),
  pickup_at timestamptz not null,
  hours integer check (hours between 2 and 12),
  flight text check (length(flight) <= 10),
  return_at timestamptz check (return_at > pickup_at),
  passengers integer not null check (passengers between 1 and 8),
  luggage integer not null check (luggage between 0 and 8),
  vehicle_choice text not null check (vehicle_choice in ('supercars', 'luxury-suvs', 'luxury-saloons', 'advise')),
  extras text[] not null default '{}' check (cardinality(extras) <= 10),
  notes text not null default '' check (length(notes) <= 1000),
  name text not null check (length(name) between 2 and 100),
  email text not null check (length(email) between 3 and 254),
  phone text not null check (length(phone) between 10 and 30),
  -- The offer, filled in by staff
  vehicle_id uuid references public.vehicles (id),
  total_pence integer check (total_pence > 0),
  deposit_pence integer check (deposit_pence > 0 and deposit_pence <= total_pence),
  currency text not null default 'gbp' check (currency = 'gbp'),
  busy_until timestamptz check (busy_until > pickup_at),
  return_busy_until timestamptz check (return_busy_until > return_at),
  offer_expires_at timestamptz,
  staff_message text not null default '' check (length(staff_message) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (journey_type = 'hourly' or destination is not null),
  check (journey_type <> 'hourly' or (hours is not null and return_at is null)),
  check (status in ('requested', 'declined', 'cancelled')
    or (vehicle_id is not null and total_pence is not null and deposit_pence is not null and busy_until is not null and offer_expires_at is not null))
);
create index bookings_by_status on public.bookings (status, pickup_at);
create index bookings_by_vehicle on public.bookings (vehicle_id);

create table public.booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references public.bookings (id),
  from_status public.booking_status,
  to_status public.booking_status not null,
  actor uuid, -- a staff member; empty for the customer or the system
  created_at timestamptz not null default now()
);
create index booking_events_by_booking on public.booking_events (booking_id, id);

create table public.vehicle_blocks (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id),
  booking_id uuid references public.bookings (id),
  kind text not null check (kind in ('hold', 'booking', 'unavailable')),
  during tstzrange not null check (not isempty(during)),
  held_until timestamptz,
  check ((kind = 'hold') = (held_until is not null)),
  check (kind = 'unavailable' or booking_id is not null),
  -- The rule that makes a double booking impossible, whatever the website does.
  constraint vehicle_blocks_no_overlap exclude using gist (vehicle_id with =, during with &&)
);
create index vehicle_blocks_by_booking on public.vehicle_blocks (booking_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  checkout_session text not null unique, -- one row per Stripe payment, however often Stripe tells us
  payment_intent text not null,
  amount_pence integer not null check (amount_pence > 0),
  currency text not null,
  status text not null check (status in ('paid', 'refund_due', 'refunded', 'refund_failed')),
  refund_id text, -- set while still refund_due when Stripe has accepted the refund but not finished it
  created_at timestamptz not null default now(),
  check (status not in ('refunded', 'refund_failed') or refund_id is not null),
  check (status <> 'paid' or refund_id is null)
);
create index payments_by_booking on public.payments (booking_id);
create unique index one_paid_deposit on public.payments (booking_id) where status = 'paid';

create table public.outbox (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  kind text not null,
  attempts integer not null default 0,
  next_try_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (booking_id, kind)
);
create index outbox_waiting on public.outbox (next_try_at) where sent_at is null;

create table public.rate_limits (
  key text primary key,
  hits integer not null,
  resets_at timestamptz not null
);

-- ---------------------------------------------------------------- access

alter table public.user_roles enable row level security;
alter table public.settings enable row level security;
alter table public.vehicles enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;
alter table public.vehicle_blocks enable row level security;
alter table public.payments enable row level security;
alter table public.outbox enable row level security;
alter table public.rate_limits enable row level security;

-- The website's own key gets no tables either: only the functions listed at the end.
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all sequences in schema public from anon, authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
-- Must cover every schema: Postgres ignores this one when limited to a schema.
alter default privileges revoke execute on functions from public;

-- ---------------------------------------------------------------- guards

-- The only moves a booking may make. Mirrors web/src/features/booking/status.ts.
create function public.guard_booking() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.status = old.status then return new; end if;
  if not (case old.status
    when 'requested' then new.status in ('awaiting_payment', 'declined', 'cancelled')
    when 'awaiting_payment' then new.status in ('confirmed', 'expired', 'cancelled')
    when 'expired' then new.status = 'confirmed' -- paid in time, but Stripe's message came late
    when 'confirmed' then new.status in ('assigned', 'cancelled')
    when 'assigned' then new.status in ('in_progress', 'cancelled')
    when 'in_progress' then new.status = 'completed'
    else false end)
  then
    raise exception 'A booking cannot move from % to %', old.status, new.status;
  end if;
  if new.status = 'confirmed' and not exists (
    select 1 from public.payments p where p.booking_id = new.id and p.status = 'paid') then
    raise exception 'A booking cannot be confirmed before it is paid';
  end if;
  return new;
end $$;
create trigger guard_booking before update on public.bookings for each row execute function public.guard_booking();

create function public.log_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_events (booking_id, to_status) values (new.id, new.status);
  elsif new.status <> old.status then
    insert into public.booking_events (booking_id, from_status, to_status, actor)
    values (new.id, old.status, new.status, nullif(current_setting('app.actor', true), '')::uuid);
  end if;
  return null;
end $$;
create trigger log_booking after insert or update on public.bookings for each row execute function public.log_booking();

-- Councils ask operators to keep booking records.
create function public.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% rows are kept, not removed or rewritten', tg_table_name;
end $$;
create trigger keep_bookings before delete on public.bookings for each row execute function public.refuse_change();
create trigger keep_events before update or delete on public.booking_events for each row execute function public.refuse_change();

-- ---------------------------------------------------------------- helpers

create function public.require_staff(p_actor uuid) returns public.staff_role
language plpgsql security definer set search_path = '' as $$
declare v_role public.staff_role;
begin
  select role into v_role from public.user_roles where user_id = p_actor;
  if v_role is null then raise exception 'Not a staff member' using errcode = '42501'; end if;
  perform set_config('app.actor', p_actor::text, true);
  return v_role;
end $$;

create function public.queue_email(p_booking uuid, p_kind text) returns void
language sql security definer set search_path = '' as $$
  insert into public.outbox (booking_id, kind) values (p_booking, p_kind) on conflict do nothing;
$$;

-- Puts a booking's journeys in the vehicle's diary. Raises exclusion_violation if any part is taken.
create function public.place_blocks(p_booking public.bookings, p_kind text, p_held_until timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare v_buffer interval;
begin
  -- One request at a time per vehicle, so two offers cannot deadlock.
  perform 1 from public.vehicles where id = p_booking.vehicle_id for update;
  select make_interval(mins => buffer_minutes) into v_buffer from public.settings;
  delete from public.vehicle_blocks
    where booking_id = p_booking.id
       or (vehicle_id = p_booking.vehicle_id and kind = 'hold' and held_until <= now());
  insert into public.vehicle_blocks (vehicle_id, booking_id, kind, held_until, during)
  select p_booking.vehicle_id, p_booking.id, p_kind, p_held_until, tstzrange(starts - v_buffer, ends + v_buffer)
  from (
    -- When the car waits between two close journeys, they become one stay.
    select p_booking.pickup_at as starts,
      case when p_booking.return_at - v_buffer < p_booking.busy_until + v_buffer then p_booking.return_busy_until else p_booking.busy_until end as ends
    union all
    select p_booking.return_at, p_booking.return_busy_until
    where p_booking.return_at - v_buffer >= p_booking.busy_until + v_buffer
  ) journeys;
end $$;

-- Example, draft, retired and too small vehicles can never carry a customer. Locks the row, so the answer holds until the end.
create function public.can_be_booked(p_vehicle uuid, p_passengers integer, p_cases integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v public.vehicles;
begin
  select * into v from public.vehicles where id = p_vehicle for update;
  return v.id is not null and v.status = 'published' and not v.is_demo
    and v.passengers >= p_passengers and v.cases >= p_cases;
end $$;

create function public.hit_rate_limit(p_key text, p_max integer, p_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits integer;
begin
  delete from public.rate_limits where resets_at < now() - interval '1 day';
  insert into public.rate_limits as r (key, hits, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at <= now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- ---------------------------------------------------------------- customers

create function public.submit_request(p_request jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_ref text;
begin
  if (p_request->>'pickup_at')::timestamptz <= now() then raise exception 'The pickup time has passed'; end if;
  loop
    -- Letters and numbers that are hard to misread aloud.
    select 'ST-' || string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '')
      into v_ref from (select uuid_send(gen_random_uuid()) as b) r, generate_series(0, 5) i;
    begin
      insert into public.bookings (reference, request_key, journey_type, pickup, stops, destination, pickup_at, hours,
        flight, return_at, passengers, luggage, vehicle_choice, extras, notes, name, email, phone)
      select v_ref, r.request_key, r.journey_type, r.pickup, coalesce(r.stops, '{}'), r.destination, r.pickup_at, r.hours,
        r.flight, r.return_at, r.passengers, r.luggage, r.vehicle_choice, coalesce(r.extras, '{}'), coalesce(r.notes, ''), r.name, r.email, r.phone
      from jsonb_to_record(p_request) as r (request_key uuid, journey_type text, pickup text, stops text[], destination text,
        pickup_at timestamptz, hours integer, flight text, return_at timestamptz, passengers integer, luggage integer,
        vehicle_choice text, extras text[], notes text, name text, email text, phone text)
      on conflict (request_key) do nothing
      returning id into v_id;
      exit;
    exception when unique_violation then null; -- the reference was taken; try another
    end;
  end loop;
  if v_id is null then
    select id into v_id from public.bookings where request_key = (p_request->>'request_key')::uuid;
  else
    perform public.queue_email(v_id, 'request_received');
    perform public.queue_email(v_id, 'staff_new_request');
  end if;
  return (select jsonb_build_object('id', id, 'reference', reference, 'link_until', coalesce(return_at, pickup_at) + interval '30 days') from public.bookings where id = v_id);
end $$;

-- What the holder of a private link may see. The link itself is checked by the website.
create function public.customer_booking(p_booking uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', b.id, 'reference', b.reference,
    -- An offer whose time is up reads as expired even before the clean-up job runs.
    'status', case when b.status = 'awaiting_payment' and b.offer_expires_at <= now()
      and not exists (select 1 from public.vehicle_blocks k where k.booking_id = b.id and k.held_until > now()) then 'expired' else b.status::text end,
    'can_pay', b.status = 'awaiting_payment' and b.offer_expires_at > now(),
    'journey_type', b.journey_type, 'pickup', b.pickup, 'stops', b.stops, 'destination', b.destination,
    'pickup_at', b.pickup_at, 'hours', b.hours, 'return_at', b.return_at, 'flight', b.flight,
    'passengers', b.passengers, 'luggage', b.luggage, 'vehicle_choice', b.vehicle_choice,
    'vehicle_name', v.name, 'vehicle_category', v.category,
    'total_pence', b.total_pence, 'deposit_pence', b.deposit_pence, 'offer_expires_at', b.offer_expires_at,
    'payment_returned', exists (select 1 from public.payments p where p.booking_id = b.id and p.status <> 'paid'),
    'staff_message', b.staff_message, 'email', b.email, 'name', b.name,
    'link_until', coalesce(b.return_at, b.pickup_at) + interval '30 days')
  from public.bookings b left join public.vehicles v on v.id = b.vehicle_id where b.id = p_booking;
$$;

create function public.customer_cancel(p_booking uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null then return 'not_found'; end if;
  if b.status not in ('requested', 'awaiting_payment') then return 'too_late'; end if;
  update public.bookings set status = 'cancelled' where id = b.id;
  delete from public.vehicle_blocks where booking_id = b.id;
  perform public.queue_email(b.id, 'cancelled');
  return 'cancelled';
end $$;

-- Checks an offer can still be paid, and keeps the car a little longer than the
-- payment page stays open. The offer's own deadline never moves.
create function public.start_payment(p_booking uuid, p_page_minutes integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  if p_page_minutes not between 30 and 60 then raise exception 'Payment pages stay open for 30 to 60 minutes'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null or b.status <> 'awaiting_payment' or b.offer_expires_at <= now() or not public.can_be_booked(b.vehicle_id, b.passengers, b.luggage) then
    return jsonb_build_object('ok', false);
  end if;
  update public.vehicle_blocks set held_until = greatest(held_until, now() + make_interval(mins => p_page_minutes + 10))
    where booking_id = b.id and kind = 'hold';
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'amount_pence', b.deposit_pence, 'currency', b.currency,
    'reference', b.reference, 'email', b.email, 'full', b.deposit_pence = b.total_pence);
end $$;

-- ---------------------------------------------------------------- payments

-- Called only after Stripe's signature has been checked. Safe to call again.
create function public.record_payment(p_booking uuid, p_session text, p_intent text, p_amount integer, p_currency text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_pay public.payments; v_ok boolean := false;
begin
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null then raise exception 'Payment for an unknown booking'; end if;

  select * into v_pay from public.payments where checkout_session = p_session;
  if v_pay.id is null then
    if b.status in ('awaiting_payment', 'expired') and p_amount = b.deposit_pence and p_currency = b.currency
      and public.can_be_booked(b.vehicle_id, b.passengers, b.luggage) then
      begin
        perform public.place_blocks(b, 'booking', null);
        insert into public.payments (booking_id, checkout_session, payment_intent, amount_pence, currency, status)
          values (b.id, p_session, p_intent, p_amount, p_currency, 'paid') returning * into v_pay;
        update public.bookings set status = 'confirmed' where id = b.id;
        perform public.queue_email(b.id, 'confirmed');
        v_ok := true;
      exception when exclusion_violation then v_ok := false; -- someone else has the car now
      end;
    end if;
    if not v_ok then
      insert into public.payments (booking_id, checkout_session, payment_intent, amount_pence, currency, status)
        values (b.id, p_session, p_intent, p_amount, p_currency, 'refund_due') returning * into v_pay;
      perform public.queue_email(b.id, 'staff_refund_due:' || v_pay.id);
    end if;
  end if;
  return jsonb_build_object('payment_id', v_pay.id, 'status', v_pay.status, 'payment_intent', v_pay.payment_intent, 'refund_id', v_pay.refund_id);
end $$;

-- What Stripe last said about a refund. The customer is told only once it has gone through.
-- A refund can fail even after it succeeded, so a failure always wins and staff are told.
create function public.record_refund(p_payment uuid, p_refund text, p_outcome text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.payments;
begin
  if p_outcome not in ('pending', 'succeeded', 'failed') then raise exception 'Unknown refund outcome'; end if;
  select * into p from public.payments where id = p_payment for update;
  if p.id is null or p.status in ('paid', 'refund_failed') or (p.refund_id is not null and p.refund_id <> p_refund) then return; end if;
  if p_outcome = 'failed' then
    update public.payments set status = 'refund_failed', refund_id = p_refund where id = p.id;
    perform public.queue_email(p.booking_id, 'staff_refund_failed:' || p.id);
  elsif p.status = 'refund_due' and p_outcome = 'succeeded' then
    update public.payments set status = 'refunded', refund_id = p_refund where id = p.id;
    perform public.queue_email(p.booking_id, 'refunded:' || p.id);
  elsif p.status = 'refund_due' then
    update public.payments set refund_id = p_refund where id = p.id;
  end if;
end $$;

-- ---------------------------------------------------------------- staff

create function public.staff_role_of(p_actor uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role::text from public.user_roles where user_id = p_actor;
$$;

create function public.staff_bookings(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select coalesce(jsonb_agg(x order by (x.status = 'requested') desc, x.pickup_at), '[]') from (
    select b.id, b.reference, b.status, b.pickup_at, b.pickup, b.destination, b.journey_type, b.passengers, b.name, b.created_at, v.name as vehicle_name
    from public.bookings b left join public.vehicles v on v.id = b.vehicle_id
    where b.pickup_at > now() - interval '7 days' or b.status in ('requested', 'awaiting_payment', 'confirmed', 'assigned', 'in_progress')
    order by (b.status = 'requested') desc, b.pickup_at limit 200) x);
end $$;

create function public.staff_booking(p_actor uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select to_jsonb(b) - 'request_key' || jsonb_build_object(
    'vehicle_name', (select name from public.vehicles where id = b.vehicle_id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('to', e.to_status, 'at', e.created_at, 'by_staff', e.actor is not null) order by e.id), '[]') from public.booking_events e where e.booking_id = b.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('status', p.status, 'amount_pence', p.amount_pence, 'at', p.created_at) order by p.created_at), '[]') from public.payments p where p.booking_id = b.id))
  from public.bookings b where b.id = p_booking);
end $$;

create function public.staff_offer(p_actor uuid, p_booking uuid, p_vehicle uuid, p_total integer, p_deposit integer,
  p_busy_until timestamptz, p_return_busy_until timestamptz, p_offer_hours integer, p_message text) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v public.vehicles; v_until timestamptz;
begin
  perform public.require_staff(p_actor);
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null or b.status <> 'requested' then return 'already_answered'; end if;
  select * into v from public.vehicles where id = p_vehicle for update;
  if v.id is null or v.status <> 'published' or v.is_demo then return 'vehicle_not_bookable'; end if;
  if v.passengers < b.passengers or v.cases < b.luggage then return 'does_not_fit'; end if;
  if (b.return_at is null) <> (p_return_busy_until is null) then return 'bad_times'; end if;
  -- An hourly hire keeps the car for every hour the customer was offered.
  if p_busy_until < b.pickup_at + make_interval(hours => coalesce(b.hours, 0)) then return 'bad_times'; end if;
  if p_busy_until <= b.pickup_at or p_busy_until > b.pickup_at + interval '3 days' or p_busy_until > b.return_at
    or p_return_busy_until <= b.return_at or p_return_busy_until > b.return_at + interval '3 days' then return 'bad_times'; end if;
  v_until := least(now() + make_interval(hours => p_offer_hours), b.pickup_at - interval '1 hour');
  if p_offer_hours not between 1 and 168 or v_until < now() + interval '30 minutes' then return 'too_soon'; end if;
  begin
    update public.bookings set vehicle_id = v.id, total_pence = p_total, deposit_pence = p_deposit, busy_until = p_busy_until,
      return_busy_until = p_return_busy_until, offer_expires_at = v_until, staff_message = coalesce(p_message, ''), status = 'awaiting_payment'
      where id = b.id returning * into b;
    perform public.place_blocks(b, 'hold', v_until);
  exception when exclusion_violation then return 'vehicle_busy';
  end;
  perform public.queue_email(b.id, 'offer_ready');
  return 'offered';
end $$;

create function public.staff_decline(p_actor uuid, p_booking uuid, p_message text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  update public.bookings set status = 'declined', staff_message = coalesce(p_message, '') where id = p_booking and status = 'requested';
  if not found then return 'already_answered'; end if;
  perform public.queue_email(p_booking, 'declined');
  return 'declined';
end $$;

create function public.staff_vehicles(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select coalesce(jsonb_agg(to_jsonb(v) order by v.status, v.name), '[]') from public.vehicles v);
end $$;

create function public.staff_save_vehicle(p_actor uuid, p_vehicle jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_vehicle->>'id')::uuid;
begin
  if public.require_staff(p_actor) <> 'admin' then return 'admin_only'; end if;
  if v_id is null then
    insert into public.vehicles (name, category, passengers, cases, licence_number, status, is_demo)
    values (p_vehicle->>'name', p_vehicle->>'category', (p_vehicle->>'passengers')::int, (p_vehicle->>'cases')::int,
      nullif(p_vehicle->>'licence_number', ''), p_vehicle->>'status', (p_vehicle->>'is_demo')::boolean);
  else
    perform 1 from public.vehicles where id = v_id for update;
    -- A car someone is paying for, or has booked, cannot become an example, be withdrawn, or stop fitting them.
    if exists (
      select 1 from public.bookings b where b.vehicle_id = v_id
        and ((p_vehicle->>'is_demo')::boolean or p_vehicle->>'status' <> 'published'
          or (p_vehicle->>'passengers')::int < b.passengers or (p_vehicle->>'cases')::int < b.luggage)
        and (b.status in ('confirmed', 'assigned', 'in_progress')
        or (b.status = 'awaiting_payment' and exists (select 1 from public.vehicle_blocks k where k.booking_id = b.id and k.held_until > now()))))
    then return 'in_use'; end if;
    update public.vehicles set name = p_vehicle->>'name', category = p_vehicle->>'category', passengers = (p_vehicle->>'passengers')::int,
      cases = (p_vehicle->>'cases')::int, licence_number = nullif(p_vehicle->>'licence_number', ''), status = p_vehicle->>'status',
      is_demo = (p_vehicle->>'is_demo')::boolean, updated_at = now() where id = v_id;
    if not found then return 'not_found'; end if;
  end if;
  return 'saved';
end $$;

-- ---------------------------------------------------------------- jobs

create function public.expire_offers() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_count integer := 0;
begin
  for v_id in
    select b.id from public.bookings b where b.status = 'awaiting_payment' and b.offer_expires_at <= now()
      and not exists (select 1 from public.vehicle_blocks k where k.booking_id = b.id and k.held_until > now())
    for update skip locked
  loop
    update public.bookings set status = 'expired' where id = v_id;
    delete from public.vehicle_blocks where booking_id = v_id;
    perform public.queue_email(v_id, 'expired');
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Hands out waiting emails once. A crashed sender's emails come back after five minutes.
create function public.claim_emails(p_limit integer) returns jsonb
language sql security definer set search_path = '' as $$
  with due as (
    select id from public.outbox where sent_at is null and next_try_at <= now() and attempts < 8
    order by created_at limit p_limit for update skip locked
  ), claimed as (
    update public.outbox o set attempts = attempts + 1, next_try_at = now() + interval '5 minutes' * power(2, o.attempts)
    from due where o.id = due.id returning o.id, o.booking_id, o.kind
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'booking', public.customer_booking(booking_id))), '[]') from claimed;
$$;

create function public.finish_email(p_email uuid, p_error text) returns void
language sql security definer set search_path = '' as $$
  update public.outbox set sent_at = case when p_error is null then now() end, last_error = left(p_error, 300) where id = p_email;
$$;

-- ---------------------------------------------------------------- who may call what

revoke execute on all functions in schema public from public, anon, authenticated, service_role;
grant usage on schema public to service_role;
grant execute on function
  public.hit_rate_limit(text, integer, integer), public.submit_request(jsonb), public.customer_booking(uuid),
  public.customer_cancel(uuid), public.start_payment(uuid, integer),
  public.record_payment(uuid, text, text, integer, text), public.record_refund(uuid, text, text),
  public.staff_role_of(uuid), public.staff_bookings(uuid), public.staff_booking(uuid, uuid),
  public.staff_offer(uuid, uuid, uuid, integer, integer, timestamptz, timestamptz, integer, text),
  public.staff_decline(uuid, uuid, text), public.staff_vehicles(uuid), public.staff_save_vehicle(uuid, jsonb),
  public.expire_offers(), public.claim_emails(integer), public.finish_email(uuid, text)
to service_role;
