-- SuperTaxi booking core: request first, then pay.
--
-- Access rule: the browser never talks to these tables. Row Level Security is
-- on everywhere with no policies, and nothing is granted to anon or
-- authenticated. The website's server calls the functions below with the
-- secret key, and each staff function checks the person's role again.

create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;

-- Office staff are dispatchers and administrators. Chauffeurs and partners see only their own work.
create type public.app_role as enum ('driver', 'partner', 'dispatcher', 'admin');
create type public.booking_status as enum (
  'requested', 'awaiting_payment', 'confirmed', 'assigned', 'in_progress',
  'completed', 'declined', 'expired', 'cancelled'
);

-- ---------------------------------------------------------------- tables

create table public.settings (
  only_row boolean primary key default true check (only_row),
  -- Time kept free before and after each journey, for travel and cleaning.
  buffer_minutes integer not null default 60 check (buffer_minutes between 0 and 720)
);
insert into public.settings default values;

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 100),
  -- The part of each journey's price that goes to the partner, in hundredths of a percent.
  share_bp integer not null check (share_bp between 0 and 10000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid references public.partners (id), -- empty for the company's own chauffeurs
  name text not null check (length(btrim(name)) between 2 and 100),
  phone text not null check (length(phone) between 10 and 30),
  email text not null check (length(email) between 3 and 254),
  licence_number text check (length(licence_number) <= 50), -- private hire driver licence
  licence_expires date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null,
  driver_id uuid unique references public.drivers (id),
  partner_id uuid references public.partners (id),
  created_at timestamptz not null default now(),
  check ((role = 'driver') = (driver_id is not null)),
  check ((role = 'partner') = (partner_id is not null))
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 100),
  category text not null check (category in ('supercars', 'luxury-suvs', 'luxury-saloons')),
  passengers integer not null check (passengers between 1 and 8), -- after the driver
  cases integer not null check (cases between 0 and 12),
  partner_id uuid references public.partners (id), -- empty for the company's own cars
  registration text check (length(registration) <= 12),
  licence_number text check (length(licence_number) <= 50),
  licence_expires date,
  insurance_expires date,
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.driver_vehicles (
  driver_id uuid not null references public.drivers (id),
  vehicle_id uuid not null references public.vehicles (id),
  primary key (driver_id, vehicle_id)
);
create index driver_vehicles_by_vehicle on public.driver_vehicles (vehicle_id);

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
  cancel_message text not null default '' check (length(cancel_message) <= 1000),
  -- The chauffeur, and what a partner earns: fixed when assigned, so later changes do not alter it
  driver_id uuid references public.drivers (id),
  partner_id uuid references public.partners (id),
  partner_share_pence integer check (partner_share_pence between 0 and total_pence),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (journey_type = 'hourly' or destination is not null),
  check (journey_type <> 'hourly' or (hours is not null and return_at is null)),
  check (status in ('requested', 'declined', 'cancelled')
    or (vehicle_id is not null and total_pence is not null and deposit_pence is not null and busy_until is not null and offer_expires_at is not null))
);
create index bookings_by_status on public.bookings (status, pickup_at);
create index bookings_by_vehicle on public.bookings (vehicle_id);
create index bookings_by_driver on public.bookings (driver_id);
create index bookings_by_partner on public.bookings (partner_id);
create index bookings_by_email on public.bookings (lower(email));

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
  note text not null default '' check (length(note) <= 200),
  check ((kind = 'hold') = (held_until is not null)),
  check (kind = 'unavailable' or booking_id is not null),
  -- The rule that makes a double booking impossible, whatever the website does.
  constraint vehicle_blocks_no_overlap exclude using gist (vehicle_id with =, during with &&)
);
create index vehicle_blocks_by_booking on public.vehicle_blocks (booking_id);

create table public.driver_blocks (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers (id),
  booking_id uuid references public.bookings (id), -- empty for time off
  during tstzrange not null check (not isempty(during)),
  note text not null default '' check (length(note) <= 200),
  constraint driver_blocks_no_overlap exclude using gist (driver_id with =, during with &&)
);
create index driver_blocks_by_booking on public.driver_blocks (booking_id);

-- Who changed what. Added to, never rewritten.
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor uuid not null,
  action text not null,
  subject uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id),
  checkout_session text not null unique, -- one row per Stripe payment, however often Stripe tells us
  payment_intent text not null,
  amount_pence integer not null check (amount_pence > 0),
  currency text not null,
  status text not null check (status in ('paid', 'refund_due', 'refunded', 'refund_failed')),
  refund_pence integer check (refund_pence between 1 and amount_pence),
  refund_id text, -- set while still refund_due when Stripe has accepted the refund but not finished it
  created_at timestamptz not null default now(),
  check (status not in ('refunded', 'refund_failed') or refund_id is not null),
  check ((status = 'paid') = (refund_pence is null)),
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
alter table public.partners enable row level security;
alter table public.drivers enable row level security;
alter table public.driver_vehicles enable row level security;
alter table public.driver_blocks enable row level security;
alter table public.audit_log enable row level security;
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
  -- Checked again here, because a licence can be changed after the chauffeur was assigned.
  if new.status = 'in_progress' and public.driver_problem(new, new.driver_id) is not null then
    raise exception 'A journey cannot start without a licensed driver and vehicle on record';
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
create trigger keep_audit before update or delete on public.audit_log for each row execute function public.refuse_change();
create trigger keep_events before update or delete on public.booking_events for each row execute function public.refuse_change();

-- ---------------------------------------------------------------- helpers

create function public.require_staff(p_actor uuid) returns public.app_role
language plpgsql security definer set search_path = '' as $$
declare v_role public.app_role;
begin
  select role into v_role from public.user_roles where user_id = p_actor and role in ('dispatcher', 'admin');
  if v_role is null then raise exception 'Not a staff member' using errcode = '42501'; end if;
  perform set_config('app.actor', p_actor::text, true);
  return v_role;
end $$;

create function public.require_admin(p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.require_staff(p_actor) <> 'admin' then raise exception 'Not an administrator' using errcode = '42501'; end if;
end $$;

create function public.note_change(p_actor uuid, p_action text, p_subject uuid, p_details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor, action, subject, details) values (p_actor, p_action, p_subject, p_details);
$$;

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
    'driver_name', case when b.status in ('assigned', 'in_progress', 'completed') then d.name end,
    'registration', case when b.status in ('assigned', 'in_progress', 'completed') then v.registration end,
    'refund_pence', (select coalesce(sum(p.refund_pence), 0) from public.payments p where p.booking_id = b.id and p.status <> 'paid'),
    'payment_returned', exists (select 1 from public.payments p where p.booking_id = b.id and p.status <> 'paid'),
    'staff_message', b.staff_message, 'cancel_message', b.cancel_message, 'email', b.email, 'name', b.name,
    'link_until', coalesce(b.return_at, b.pickup_at) + interval '30 days')
  from public.bookings b left join public.vehicles v on v.id = b.vehicle_id left join public.drivers d on d.id = b.driver_id where b.id = p_booking;
$$;

-- Every booking made with one email address. The website checks first that the visitor owns it.
create function public.customer_bookings(p_email text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.customer_booking(x.id) order by x.pickup_at desc), '[]') from (
    select id, pickup_at from public.bookings where lower(email) = lower(p_email) order by pickup_at desc limit 100) x;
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
      insert into public.payments (booking_id, checkout_session, payment_intent, amount_pence, currency, status, refund_pence)
        values (b.id, p_session, p_intent, p_amount, p_currency, 'refund_due', p_amount) returning * into v_pay;
      perform public.queue_email(b.id, 'staff_refund_due:' || v_pay.id);
    end if;
  end if;
  return jsonb_build_object('payment_id', v_pay.id, 'status', v_pay.status);
end $$;

-- Money owed back that Stripe has not been asked for yet. The website asks, and asks again until it answers.
create function public.refunds_to_make() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('payment_id', id, 'payment_intent', payment_intent, 'refund_pence', refund_pence)), '[]')
  from (select * from public.payments where status = 'refund_due' and refund_id is null order by created_at limit 20) p;
$$;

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

-- Why a chauffeur cannot take a booking, or null when they can.
create function public.driver_problem(b public.bookings, p_driver uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare d public.drivers; v public.vehicles;
  v_last date := (greatest(b.busy_until, b.return_busy_until) at time zone 'Europe/London')::date;
begin
  select * into d from public.drivers where id = p_driver;
  select * into v from public.vehicles where id = b.vehicle_id;
  return case
    when d.id is null or not d.active then 'not_active'
    when v.licence_number is null or v.licence_expires is null or v.licence_expires < v_last then 'vehicle_licence'
    when v.insurance_expires is null or v.insurance_expires < v_last then 'vehicle_insurance'
    when not exists (select 1 from public.driver_vehicles x where x.driver_id = d.id and x.vehicle_id = v.id) then 'not_this_car'
    when d.licence_number is null or d.licence_expires is null or d.licence_expires < v_last then 'driver_licence'
    when exists (select 1 from public.driver_blocks k join public.vehicle_blocks j on j.booking_id = b.id and j.during && k.during
      where k.driver_id = d.id and k.booking_id is distinct from b.id) then 'driver_busy' end;
end $$;

create function public.driver_choices(b public.bookings) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'problem', public.driver_problem(b, d.id)) order by d.name), '[]')
  from public.drivers d where d.active;
$$;

create function public.staff_booking(p_actor uuid, p_booking uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select to_jsonb(b) - 'request_key' || jsonb_build_object(
    'vehicle_name', (select name from public.vehicles where id = b.vehicle_id),
    'driver_name', (select name from public.drivers where id = b.driver_id),
    'drivers', case when b.status in ('confirmed', 'assigned') then public.driver_choices(b) else '[]' end,
    'events', (select coalesce(jsonb_agg(jsonb_build_object('to', e.to_status, 'at', e.created_at, 'by_staff', e.actor is not null) order by e.id), '[]') from public.booking_events e where e.booking_id = b.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('status', p.status, 'amount_pence', p.amount_pence, 'refund_pence', p.refund_pence, 'at', p.created_at) order by p.created_at), '[]') from public.payments p where p.booking_id = b.id))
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
  perform public.note_change(p_actor, 'offer', b.id, jsonb_build_object('vehicle', v.name, 'total_pence', p_total, 'deposit_pence', p_deposit));
  perform public.queue_email(b.id, 'offer_ready');
  return 'offered';
end $$;

create function public.staff_decline(p_actor uuid, p_booking uuid, p_message text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  update public.bookings set status = 'declined', staff_message = coalesce(p_message, '') where id = p_booking and status = 'requested';
  if not found then return 'already_answered'; end if;
  perform public.note_change(p_actor, 'decline', p_booking);
  perform public.queue_email(p_booking, 'declined');
  return 'declined';
end $$;

-- Withdraws an offer or cancels a paid booking. Staff decide the refund: the website has no cancellation rule of its own.
create function public.staff_cancel(p_actor uuid, p_booking uuid, p_refund integer, p_message text) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_pay public.payments;
begin
  perform public.require_staff(p_actor);
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null or b.status not in ('awaiting_payment', 'confirmed', 'assigned') then return 'too_late'; end if;
  select * into v_pay from public.payments where booking_id = b.id and status = 'paid' for update;
  if p_refund is null or p_refund < 0 or p_refund > coalesce(v_pay.amount_pence, 0) then return 'bad_refund'; end if;
  update public.bookings set status = 'cancelled', cancel_message = coalesce(p_message, '') where id = b.id;
  delete from public.vehicle_blocks where booking_id = b.id;
  delete from public.driver_blocks where booking_id = b.id;
  if p_refund > 0 then update public.payments set status = 'refund_due', refund_pence = p_refund where id = v_pay.id; end if;
  perform public.note_change(p_actor, 'cancel', b.id, jsonb_build_object('refund_pence', p_refund, 'paid_pence', v_pay.amount_pence));
  perform public.queue_email(b.id, 'cancelled_by_staff' || case when p_refund > 0 then ':' || v_pay.id else '' end);
  if b.driver_id is not null then perform public.queue_email(b.id, 'driver_removed:' || b.driver_id || ':cancelled'); end if;
  return 'cancelled';
end $$;

create function public.staff_assign(p_actor uuid, p_booking uuid, p_driver uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_problem text; v_partner public.partners; v_turn bigint;
begin
  perform public.require_staff(p_actor);
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null or b.status not in ('confirmed', 'assigned') then return 'not_ready'; end if;
  if b.driver_id = p_driver then return 'assigned'; end if;
  perform 1 from public.drivers where id = p_driver for update;
  v_problem := public.driver_problem(b, p_driver);
  if v_problem is not null then return v_problem; end if;
  begin
    delete from public.driver_blocks where booking_id = b.id;
    insert into public.driver_blocks (driver_id, booking_id, during)
      select p_driver, b.id, during from public.vehicle_blocks where booking_id = b.id;
  exception when exclusion_violation then return 'driver_busy'; -- the old times come back too
  end;
  select p.* into v_partner from public.partners p join public.vehicles v on v.partner_id = p.id where v.id = b.vehicle_id;
  update public.bookings set status = 'assigned', driver_id = p_driver,
    -- Agreed at the first assignment. Changing the chauffeur keeps it.
    partner_id = case when b.driver_id is null then v_partner.id else b.partner_id end,
    partner_share_pence = case when b.driver_id is not null then b.partner_share_pence
      when v_partner.id is not null then round(b.total_pence::numeric * v_partner.share_bp / 10000) end
    where id = b.id;
  perform public.note_change(p_actor, 'assign', b.id, jsonb_build_object('driver', p_driver));
  -- The number keeps these emails apart when a booking moves from one chauffeur to another and back.
  select max(id) into v_turn from public.audit_log;
  if b.driver_id is not null then perform public.queue_email(b.id, 'driver_removed:' || b.driver_id || ':' || v_turn); end if;
  perform public.queue_email(b.id, 'driver_job:' || p_driver || ':' || v_turn);
  perform public.queue_email(b.id, 'chauffeur_assigned:' || p_driver || ':' || v_turn);
  return 'assigned';
end $$;

-- Keeps a car or chauffeur free of work, for servicing or time off.
create function public.staff_block(p_actor uuid, p_kind text, p_id uuid, p_from timestamptz, p_until timestamptz, p_note text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  if p_until <= p_from or p_until > p_from + interval '1 year' then return 'bad_times'; end if;
  begin
    if p_kind = 'vehicle' then
      perform 1 from public.vehicles where id = p_id for update;
      delete from public.vehicle_blocks where vehicle_id = p_id and kind = 'hold' and held_until <= now();
      insert into public.vehicle_blocks (vehicle_id, kind, during, note) values (p_id, 'unavailable', tstzrange(p_from, p_until), coalesce(p_note, ''));
    elsif p_kind = 'driver' then
      insert into public.driver_blocks (driver_id, during, note) values (p_id, tstzrange(p_from, p_until), coalesce(p_note, ''));
    else raise exception 'Unknown kind'; end if;
  exception when exclusion_violation then return 'busy';
  end;
  perform public.note_change(p_actor, 'block', p_id, jsonb_build_object('from', p_from, 'until', p_until));
  return 'blocked';
end $$;

-- Removes time off or servicing. Never touches a booking's own time.
create function public.staff_unblock(p_actor uuid, p_block uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_subject uuid;
begin
  perform public.require_staff(p_actor);
  delete from public.vehicle_blocks where id = p_block and kind = 'unavailable' returning vehicle_id into v_subject;
  if v_subject is null then delete from public.driver_blocks where id = p_block and booking_id is null returning driver_id into v_subject; end if;
  if v_subject is not null then perform public.note_change(p_actor, 'unblock', v_subject); end if;
end $$;

create function public.staff_drivers(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object(
    'partner_name', (select name from public.partners where id = d.partner_id),
    'can_sign_in', exists (select 1 from public.user_roles where driver_id = d.id),
    'vehicles', (select coalesce(jsonb_agg(vehicle_id), '[]') from public.driver_vehicles where driver_id = d.id),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from', lower(during), 'until', upper(during), 'note', note) order by during), '[]')
      from public.driver_blocks where driver_id = d.id and booking_id is null and upper(during) > now()))
    order by d.active desc, d.name), '[]') from public.drivers d);
end $$;

create function public.admin_save_driver(p_actor uuid, p_driver jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_driver->>'id')::uuid; r public.drivers;
begin
  perform public.require_admin(p_actor);
  r := jsonb_populate_record(null::public.drivers, p_driver);
  if v_id is null then
    insert into public.drivers (partner_id, name, phone, email, licence_number, licence_expires, active)
      values (r.partner_id, r.name, r.phone, r.email, nullif(r.licence_number, ''), r.licence_expires, r.active) returning id into v_id;
  else
    perform 1 from public.drivers where id = v_id for update;
    if not r.active and exists (select 1 from public.bookings where driver_id = v_id and status in ('assigned', 'in_progress')) then return 'in_use'; end if;
    update public.drivers set partner_id = r.partner_id, name = r.name, phone = r.phone, email = r.email, licence_number = nullif(r.licence_number, ''),
      licence_expires = r.licence_expires, active = r.active, updated_at = now() where id = v_id;
    if not found then return 'not_found'; end if;
  end if;
  delete from public.driver_vehicles where driver_id = v_id;
  insert into public.driver_vehicles (driver_id, vehicle_id) select distinct v_id, x::uuid from jsonb_array_elements_text(p_driver->'vehicles') x;
  perform public.note_change(p_actor, 'save_driver', v_id);
  return 'saved';
end $$;

create function public.staff_partners(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select coalesce(jsonb_agg(to_jsonb(p) order by p.name), '[]') from public.partners p);
end $$;

create function public.admin_save_partner(p_actor uuid, p_partner jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_partner->>'id')::uuid;
begin
  perform public.require_admin(p_actor);
  if v_id is null then
    insert into public.partners (name, share_bp, active) values (p_partner->>'name', (p_partner->>'share_bp')::int, (p_partner->>'active')::boolean) returning id into v_id;
  else
    update public.partners set name = p_partner->>'name', share_bp = (p_partner->>'share_bp')::int, active = (p_partner->>'active')::boolean, updated_at = now() where id = v_id;
    if not found then return 'not_found'; end if;
  end if;
  perform public.note_change(p_actor, 'save_partner', v_id, jsonb_build_object('share_bp', (p_partner->>'share_bp')::int));
  return 'saved';
end $$;

create function public.admin_people(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin(p_actor);
  return (select coalesce(jsonb_agg(jsonb_build_object('user_id', r.user_id, 'email', u.email, 'role', r.role,
    'works_as', coalesce((select name from public.drivers where id = r.driver_id), (select name from public.partners where id = r.partner_id))) order by r.role desc, u.email), '[]')
    from public.user_roles r join auth.users u on u.id = r.user_id);
end $$;

-- Gives, changes or takes away a role. Nobody can change their own, so an administrator always remains.
create function public.admin_set_role(p_actor uuid, p_user uuid, p_role text, p_link uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin(p_actor);
  if p_user = p_actor then return 'yourself'; end if;
  if p_role is null then delete from public.user_roles where user_id = p_user;
  else
    begin
      insert into public.user_roles (user_id, role, driver_id, partner_id)
        values (p_user, p_role::public.app_role, case when p_role = 'driver' then p_link end, case when p_role = 'partner' then p_link end)
        on conflict (user_id) do update set role = excluded.role, driver_id = excluded.driver_id, partner_id = excluded.partner_id;
    exception when unique_violation then return 'already_linked';
    end;
  end if;
  perform public.note_change(p_actor, 'set_role', p_user, jsonb_build_object('role', p_role));
  return 'saved';
end $$;

create function public.admin_history(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin(p_actor);
  return (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (
    select a.id, a.action, a.details, a.created_at as at, u.email as who,
      coalesce((select reference from public.bookings where id = a.subject), (select name from public.vehicles where id = a.subject),
        (select name from public.drivers where id = a.subject), (select name from public.partners where id = a.subject), (select email from auth.users where id = a.subject)) as subject
    from public.audit_log a left join auth.users u on u.id = a.actor order by a.id desc limit 200) x);
end $$;

create function public.staff_vehicles(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_staff(p_actor);
  return (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object(
    'partner_name', (select name from public.partners where id = v.partner_id),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from', lower(during), 'until', upper(during), 'note', note) order by during), '[]')
      from public.vehicle_blocks where vehicle_id = v.id and kind = 'unavailable' and upper(during) > now()))
    order by v.status, v.name), '[]') from public.vehicles v);
end $$;

create function public.staff_save_vehicle(p_actor uuid, p_vehicle jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p_vehicle->>'id')::uuid;
begin
  if public.require_staff(p_actor) <> 'admin' then return 'admin_only'; end if;
  if v_id is null then
    insert into public.vehicles (name, category, passengers, cases, licence_number, status, is_demo, registration, licence_expires, insurance_expires, partner_id)
    values (p_vehicle->>'name', p_vehicle->>'category', (p_vehicle->>'passengers')::int, (p_vehicle->>'cases')::int,
      nullif(p_vehicle->>'licence_number', ''), p_vehicle->>'status', (p_vehicle->>'is_demo')::boolean,
      nullif(p_vehicle->>'registration', ''), (p_vehicle->>'licence_expires')::date, (p_vehicle->>'insurance_expires')::date, (p_vehicle->>'partner_id')::uuid) returning id into v_id;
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
      registration = nullif(p_vehicle->>'registration', ''), licence_expires = (p_vehicle->>'licence_expires')::date,
      insurance_expires = (p_vehicle->>'insurance_expires')::date, partner_id = (p_vehicle->>'partner_id')::uuid,
      is_demo = (p_vehicle->>'is_demo')::boolean, updated_at = now() where id = v_id;
    if not found then return 'not_found'; end if;
  end if;
  perform public.note_change(p_actor, 'save_vehicle', v_id);
  return 'saved';
end $$;

-- ---------------------------------------------------------------- chauffeurs and partners

create function public.require_driver(p_actor uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_driver uuid;
begin
  select r.driver_id into v_driver from public.user_roles r join public.drivers d on d.id = r.driver_id where r.user_id = p_actor and r.role = 'driver' and d.active;
  if v_driver is null then raise exception 'Not a chauffeur' using errcode = '42501'; end if;
  perform set_config('app.actor', p_actor::text, true);
  return v_driver;
end $$;

-- A chauffeur's own journeys, from yesterday on. No prices and no email address.
create function public.driver_jobs(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_driver uuid := public.require_driver(p_actor);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'reference', b.reference, 'status', b.status, 'journey_type', b.journey_type,
    'pickup', b.pickup, 'stops', b.stops, 'destination', b.destination, 'pickup_at', b.pickup_at, 'hours', b.hours, 'return_at', b.return_at, 'flight', b.flight,
    'passengers', b.passengers, 'luggage', b.luggage, 'extras', b.extras, 'notes', b.notes, 'name', b.name, 'phone', b.phone,
    'vehicle_name', v.name, 'registration', v.registration) order by b.pickup_at), '[]')
    from public.bookings b join public.vehicles v on v.id = b.vehicle_id
    where b.driver_id = v_driver and (b.status in ('assigned', 'in_progress') or (b.status = 'completed' and greatest(b.busy_until, b.return_busy_until) > now() - interval '1 day')));
end $$;

-- Starts or finishes a journey. The chauffeur does it, or the office if they cannot.
create function public.move_journey(p_actor uuid, p_booking uuid, p_to text) returns text
language plpgsql security definer set search_path = '' as $$
declare b public.bookings; v_driver uuid; v_problem text;
begin
  if (select role from public.user_roles where user_id = p_actor) = 'driver' then v_driver := public.require_driver(p_actor);
  else perform public.require_staff(p_actor); end if;
  -- Lock first, then check whose it is: the office may be giving it to someone else right now.
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null or (v_driver is not null and b.driver_id is distinct from v_driver) then return 'not_yours'; end if;
  if b.status::text = p_to then return 'moved'; end if; -- pressed twice
  if p_to = 'in_progress' and b.status = 'assigned' then
    if b.pickup_at > now() + interval '12 hours' then return 'too_early'; end if;
    v_problem := public.driver_problem(b, b.driver_id);
    if v_problem is not null then return v_problem; end if;
  elsif not (p_to = 'completed' and b.status = 'in_progress') then return 'not_now';
  elsif b.return_at > now() then return 'return_first'; -- finishing now would lose the journey back
  end if;
  update public.bookings set status = p_to::public.booking_status where id = b.id;
  return 'moved';
end $$;

-- A partner's cars, their journeys and earnings. Nothing about the customer, not even an address.
create function public.partner_view(p_actor uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.partners;
begin
  select x.* into p from public.user_roles r join public.partners x on x.id = r.partner_id where r.user_id = p_actor and r.role = 'partner' and x.active;
  if p.id is null then raise exception 'Not a partner' using errcode = '42501'; end if;
  return jsonb_build_object('name', p.name, 'share_bp', p.share_bp,
    'vehicles', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'registration', registration, 'status', status, 'licence_expires', licence_expires, 'insurance_expires', insurance_expires) order by name), '[]')
      from public.vehicles where partner_id = p.id and not is_demo),
    'journeys', (select coalesce(jsonb_agg(jsonb_build_object('reference', b.reference, 'status', b.status, 'pickup_at', b.pickup_at, 'busy_until', greatest(b.busy_until, b.return_busy_until),
        'vehicle_name', v.name, 'driver_name', (select name from public.drivers where id = b.driver_id), 'share_pence', b.partner_share_pence) order by b.pickup_at desc), '[]')
      from public.bookings b join public.vehicles v on v.id = b.vehicle_id
      where b.partner_id = p.id and b.status in ('assigned', 'in_progress', 'completed') and b.pickup_at > now() - interval '1 year'));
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
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'booking', public.customer_booking(booking_id),
    'refund_pence', (select refund_pence from public.payments where id::text = split_part(kind, ':', 2)), -- this refund, not the booking's total
    -- Things can change while an email waits: a refund can fail and a journey can go to someone else.
    'still_true', case split_part(kind, ':', 1)
      when 'refunded' then exists (select 1 from public.payments where id::text = split_part(kind, ':', 2) and status = 'refunded')
      when 'driver_job' then exists (select 1 from public.bookings b where b.id = booking_id and b.status = 'assigned' and b.driver_id::text = split_part(kind, ':', 2))
      when 'chauffeur_assigned' then exists (select 1 from public.bookings b where b.id = booking_id and b.status = 'assigned' and b.driver_id::text = split_part(kind, ':', 2))
      when 'driver_removed' then not exists (select 1 from public.bookings b where b.id = booking_id and b.status <> 'cancelled' and b.driver_id::text = split_part(kind, ':', 2))
      else true end,
    'driver', (select jsonb_build_object('name', name, 'email', email) from public.drivers where kind like 'driver\_%' and id::text = split_part(kind, ':', 2)))), '[]') from claimed;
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
  public.customer_bookings(text), public.refunds_to_make(), public.staff_cancel(uuid, uuid, integer, text), public.staff_assign(uuid, uuid, uuid),
  public.staff_block(uuid, text, uuid, timestamptz, timestamptz, text), public.staff_unblock(uuid, uuid), public.staff_drivers(uuid), public.staff_partners(uuid),
  public.admin_save_driver(uuid, jsonb), public.admin_save_partner(uuid, jsonb), public.admin_people(uuid), public.admin_set_role(uuid, uuid, text, uuid), public.admin_history(uuid),
  public.driver_jobs(uuid), public.move_journey(uuid, uuid, text), public.partner_view(uuid),
  public.expire_offers(), public.claim_emails(integer), public.finish_email(uuid, text)
to service_role;
