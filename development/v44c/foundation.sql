-- V4.4C migration source. Generate a migration using the Supabase CLI before applying.
-- Do not run against production before the cutover checklist in README.md passes.
begin;

create table public.championship_events (
  event_code text primary key,
  starts_at timestamptz not null,
  venue text not null,
  competition_format text not null check (competition_format = 'individual_stroke_play'),
  holes integer not null check (holes = 18),
  capacity integer check (capacity between 1 and 72),
  registration_enabled boolean not null default false,
  square_environment text check (square_environment in ('sandbox','production')),
  square_location_id text,
  policy_versions jsonb,
  check (not registration_enabled or (
    capacity is not null and square_environment is not null
    and nullif(btrim(square_location_id),'') is not null
    and policy_versions is not null
    and jsonb_typeof(policy_versions) = 'object'
    and coalesce(length(btrim(policy_versions->>'terms')),0)>0
    and coalesce(length(btrim(policy_versions->>'refund')),0)>0
    and coalesce(length(btrim(policy_versions->>'waiver')),0)>0
    and coalesce(length(btrim(policy_versions->>'rules')),0)>0
  ))
);

insert into public.championship_events
  (event_code, starts_at, venue, competition_format, holes)
values ('the-gallaspy-2027', '2027-06-21 10:00:00 America/New_York',
        'Sugar Creek Golf & Tennis', 'individual_stroke_play',18);

create table public.championship_registration_operations (
  id uuid primary key default gen_random_uuid(),
  event_code text not null references public.championship_events(event_code),
  purchaser_user_id uuid not null,
  purchaser_email text not null,
  request_key uuid not null,
  channel text not null check(channel in ('website','native')),
  state text not null default 'reserved'
    check(state in ('reserved','processing','confirmed','expired','failed')),
  player_quantity integer not null check(player_quantity between 1 and 4),
  price_per_player_cents integer not null check(price_per_player_cents in (10000,15000,20000)),
  total_amount_cents integer generated always as (price_per_player_cents * player_quantity) stored,
  currency text not null default 'USD' check(currency='USD'),
  players_snapshot jsonb not null check(jsonb_typeof(players_snapshot)='array'),
  policy_versions jsonb not null,
  purchaser_accepted_at timestamptz not null default clock_timestamp(),
  square_environment text not null check(square_environment in ('sandbox','production')),
  square_location_id text not null,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  payment_started_at timestamptz,
  square_payment_id text unique,
  registration_id uuid unique references public.invitational_registrations(id),
  unique(event_code,purchaser_user_id,request_key),
  check(jsonb_array_length(players_snapshot)=player_quantity),
  check((state='confirmed') = (registration_id is not null)),
  check(state<>'confirmed' or square_payment_id is not null)
);
create index championship_ops_capacity_idx
  on public.championship_registration_operations(event_code,state,expires_at);
create index championship_ops_recovery_idx
  on public.championship_registration_operations(payment_started_at)
  where state='processing';

create table public.championship_players (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null references public.championship_registration_operations(id),
  player_position integer not null check(player_position between 1 and 4),
  first_name text not null,
  last_name text not null,
  email text not null check(email=lower(btrim(email))),
  division text not null check(division in ('mens','womens')),
  phone text,
  city text,
  state text,
  shirt_size text,
  claimed_user_id uuid,
  player_policy_versions jsonb,
  player_accepted_at timestamptz,
  media_consent boolean,
  unique(operation_id,player_position),
  unique(operation_id,email),
  check ((claimed_user_id is null and player_accepted_at is null and player_policy_versions is null and media_consent is null)
      or (claimed_user_id is not null and player_accepted_at is not null and player_policy_versions is not null and media_consent is not null))
);
create index championship_players_email_idx on public.championship_players(email,operation_id);
create index championship_players_claim_idx on public.championship_players(claimed_user_id) where claimed_user_id is not null;

-- Existing registration remains the payment receipt/compatibility record.
alter table public.invitational_registrations
  add column championship_operation_id uuid unique references public.championship_registration_operations(id);

-- Once enabled, legacy insert paths must not bypass the transaction engine.
-- This is NOT sufficient to prevent old endpoints from charging before insert:
-- both legacy HTTP writers must be replaced/gated BEFORE activation.
create function public.gallaspy_v44c_guard_legacy() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.championship_operation_id is null and exists (
    select 1 from public.championship_events
    where event_code='the-gallaspy-2027' and registration_enabled
  ) then
    raise exception 'championship_engine_required';
  end if;
  return new;
end $$;
create trigger championship_operation_required
before insert on public.invitational_registrations
for each row execute function public.gallaspy_v44c_guard_legacy();

-- Pure function: server time is authoritative; caller cannot set an amount.
create function public.gallaspy_v44c_price(p_at timestamptz)
returns integer language sql immutable security invoker set search_path='' as $$
 select case
 when p_at >= '2026-12-09 00:00:00 America/New_York'::timestamptz
  and p_at < '2027-02-02 00:00:00 America/New_York'::timestamptz then 10000
 when p_at >= '2027-02-02 00:00:00 America/New_York'::timestamptz
  and p_at < '2027-05-02 00:00:00 America/New_York'::timestamptz then 15000
 when p_at >= '2027-05-02 00:00:00 America/New_York'::timestamptz
  and p_at < '2027-06-02 00:00:00 America/New_York'::timestamptz then 20000
 else null end
$$;

-- Advisory quote only; authoritative capacity is checked by reserve under lock.
create function public.gallaspy_v44c_quote(p_event text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'eventCode', e.event_code, 'pricePerPlayerCents', public.gallaspy_v44c_price(now()),
  'currency','USD','maxPlayersPerPurchase',4,'policyVersions',e.policy_versions,
  'registrationEnabled', e.registration_enabled and public.gallaspy_v44c_price(now()) is not null
    and not exists(select 1 from public.invitational_registrations where championship_operation_id is null),
  'remainingSeats',case when e.capacity is null then null else greatest(0,e.capacity-coalesce((
    select sum(ro.player_quantity) from public.championship_registration_operations ro
    where ro.event_code=e.event_code and (ro.state in ('processing','confirmed')
       or (ro.state='reserved' and ro.expires_at>now()))
  ),0)) end,
  'capacityVerified',false,'reservationCreated',false,'paymentAuthorized',false
 ) from public.championship_events e where e.event_code=p_event
$$;

-- Event row is always locked first for all state transitions. This serializes
-- seat counting, duplicate email checks, and changes to the event configuration.
create function public.gallaspy_v44c_reserve(
 p_event text, p_user uuid, p_email text, p_key uuid, p_channel text,
 p_players jsonb, p_versions jsonb, p_accepted boolean
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 e public.championship_events%rowtype;
 o public.championship_registration_operations%rowtype;
 t timestamptz;
 expiry timestamptz;
 n integer;
 price integer;
 used integer;
 item jsonb;
 pos integer := 0;
begin
 if p_user is null or p_key is null or p_email is null
    or p_channel is null or p_channel not in ('website','native')
    or p_accepted is distinct from true then
   raise exception 'invalid_request';
 end if;
 if jsonb_typeof(p_players) is distinct from 'array' then raise exception 'invalid_players'; end if;
 n := jsonb_array_length(p_players);
 if n not between 1 and 4 then raise exception 'invalid_quantity'; end if;
 for item in select value from jsonb_array_elements(p_players) loop
   if jsonb_typeof(item) is distinct from 'object'
      or coalesce(length(btrim(item->>'firstName')),0) not between 1 and 80
      or coalesce(length(btrim(item->>'lastName')),0) not between 1 and 80
      or coalesce(length(item->>'email'),0) not between 3 and 254
      or (item->>'email') is distinct from lower(btrim(item->>'email'))
      or coalesce(item->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or coalesce(item->>'division','') not in ('mens','womens')
      or coalesce(length(item->>'phone'),0)>40
      or coalesce(length(item->>'city'),0)>100
      or coalesce(length(item->>'state'),0)>100
      or coalesce(length(item->>'shirtSize'),0)>30
      or (item - array['firstName','lastName','email','division','phone','city','state','shirtSize']::text[]) <> '{}'::jsonb then
     raise exception 'invalid_player';
   end if;
 end loop;
 if (select count(distinct value->>'email') from jsonb_array_elements(p_players)) <> n then
   raise exception 'duplicate_player_email';
 end if;
 select * into e from public.championship_events where event_code=p_event for update;
 if not found then raise exception 'event_not_found'; end if;
 t := clock_timestamp();
 -- An expired reservation is released, but processing/uncertain attempts NEVER
 -- expire automatically: they may have an unresolved external payment.
 update public.championship_registration_operations set state='expired'
 where event_code=p_event and state='reserved' and expires_at<=t;
 select * into o from public.championship_registration_operations
 where event_code=p_event and purchaser_user_id=p_user and request_key=p_key;
 if found then
   if o.players_snapshot is distinct from p_players or o.policy_versions is distinct from p_versions
      or o.purchaser_email is distinct from p_email or o.channel is distinct from p_channel then
     raise exception 'idempotency_conflict';
   end if;
   return to_jsonb(o);
 end if;
 price := public.gallaspy_v44c_price(t);
 if not e.registration_enabled or price is null then raise exception 'registration_closed'; end if;
 if p_versions is distinct from e.policy_versions then raise exception 'policy_version_changed'; end if;
 -- Never enable while historical/unlinked rows exist without reconciliation.
 if exists(select 1 from public.invitational_registrations where championship_operation_id is null)
   then raise exception 'legacy_reconciliation_required'; end if;
 select coalesce(sum(player_quantity),0)::integer into used
 from public.championship_registration_operations
 where event_code=p_event and state in ('reserved','processing','confirmed');
 if used+n>e.capacity then raise exception 'capacity_unavailable'; end if;
 if exists (
   select 1 from public.championship_players cp
   join public.championship_registration_operations ro on ro.id=cp.operation_id
   where ro.event_code=p_event and ro.state in ('reserved','processing','confirmed')
     and cp.email in (select value->>'email' from jsonb_array_elements(p_players))
 ) then raise exception 'player_already_reserved'; end if;
 expiry := least(t+interval '10 minutes', case price
  when 10000 then '2027-02-02 00:00:00 America/New_York'::timestamptz
  when 15000 then '2027-05-02 00:00:00 America/New_York'::timestamptz
  else '2027-06-02 00:00:00 America/New_York'::timestamptz end);
 insert into public.championship_registration_operations(
  event_code,purchaser_user_id,purchaser_email,request_key,channel,
  player_quantity,price_per_player_cents,players_snapshot,policy_versions,
  square_environment,square_location_id,expires_at
 ) values(p_event,p_user,p_email,p_key,p_channel,n,price,p_players,p_versions,
  e.square_environment,e.square_location_id,expiry)
 returning * into o;
 for item in select value from jsonb_array_elements(p_players) loop
   pos:=pos+1;
   insert into public.championship_players(operation_id,player_position,first_name,last_name,email,division,phone,city,state,shirt_size)
   values(o.id,pos,btrim(item->>'firstName'),btrim(item->>'lastName'),item->>'email',item->>'division',
    item->>'phone',item->>'city',item->>'state',item->>'shirtSize');
 end loop;
 return to_jsonb(o);
end $$;

create function public.gallaspy_v44c_begin_payment(
 p_operation uuid,p_user uuid,p_environment text,p_location text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.championship_events%rowtype; o public.championship_registration_operations%rowtype;
begin
 select ce.* into e from public.championship_events ce
 join public.championship_registration_operations ro on ro.event_code=ce.event_code
 where ro.id=p_operation and ro.purchaser_user_id=p_user for update of ce;
 if not found then raise exception 'operation_not_found'; end if;
 select * into o from public.championship_registration_operations
 where id=p_operation and purchaser_user_id=p_user for update;
 if o.state<>'reserved' then return jsonb_build_object('started',false,'operation',to_jsonb(o)); end if;
 if o.expires_at<=clock_timestamp() then
   update public.championship_registration_operations set state='expired' where id=o.id returning * into o;
   return jsonb_build_object('started',false,'operation',to_jsonb(o));
 end if;
 if not e.registration_enabled or e.policy_versions is distinct from o.policy_versions
   or e.square_environment is distinct from o.square_environment
   or e.square_location_id is distinct from o.square_location_id
   or o.square_environment is distinct from p_environment
   or o.square_location_id is distinct from p_location
   then raise exception 'configuration_changed'; end if;
 if exists(select 1 from public.invitational_registrations where championship_operation_id is null)
   then raise exception 'legacy_reconciliation_required'; end if;
 update public.championship_registration_operations set state='processing',payment_started_at=clock_timestamp()
 where id=o.id returning * into o;
 return jsonb_build_object('started',true,'operation',to_jsonb(o));
end $$;

-- Journal a verified provider ID before finalization; a database failure after
-- this point can be recovered by GetPayment without a second charge.
create function public.gallaspy_v44c_observe_payment(
 p_operation uuid,p_payment_id text,p_reference text,p_amount integer,p_currency text,
 p_environment text,p_location text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare o public.championship_registration_operations%rowtype;
begin
 perform 1 from public.championship_events ce join public.championship_registration_operations ro
 on ro.event_code=ce.event_code where ro.id=p_operation for update of ce;
 if not found then raise exception 'operation_not_found'; end if;
 select * into o from public.championship_registration_operations where id=p_operation for update;
 if nullif(btrim(p_payment_id),'') is null or p_reference is distinct from o.id::text
  or p_amount is distinct from o.total_amount_cents or p_currency is distinct from o.currency
  or p_environment is distinct from o.square_environment or p_location is distinct from o.square_location_id
  or (o.square_payment_id is not null and o.square_payment_id is distinct from p_payment_id)
 then raise exception 'payment_mismatch'; end if;
 if o.state in ('confirmed','failed') then return to_jsonb(o); end if;
 if o.state<>'processing' then raise exception 'payment_not_started'; end if;
 update public.championship_registration_operations set square_payment_id=p_payment_id
 where id=o.id returning * into o;
 return to_jsonb(o);
end $$;

-- Only a trusted server that retrieved/validated a Square Payment may call this.
-- Square payment IDs and operation references are durable, no payment nonce is stored.
create function public.gallaspy_v44c_finalize(
 p_operation uuid,p_payment_id text,p_reference text,p_amount integer,p_currency text,
 p_environment text,p_location text,p_status text,p_receipt_url text
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.championship_events%rowtype; o public.championship_registration_operations%rowtype;
 r public.invitational_registrations%rowtype; first_player jsonb;
begin
 select ce.* into e from public.championship_events ce
 join public.championship_registration_operations ro on ro.event_code=ce.event_code
 where ro.id=p_operation for update of ce;
 if not found then raise exception 'operation_not_found'; end if;
 select * into o from public.championship_registration_operations where id=p_operation for update;
 if nullif(btrim(p_payment_id),'') is null or p_reference is distinct from o.id::text
  or p_amount is distinct from o.total_amount_cents or p_currency is distinct from o.currency
  or p_environment is distinct from o.square_environment or p_location is distinct from o.square_location_id
  or (o.square_payment_id is not null and o.square_payment_id is distinct from p_payment_id)
  or coalesce(p_status,'') not in ('COMPLETED','FAILED','CANCELED')
  then raise exception 'payment_mismatch'; end if;
 if o.state in ('confirmed','failed') then
   if o.square_payment_id is distinct from p_payment_id
    or (o.state='confirmed') is distinct from (p_status='COMPLETED') then raise exception 'payment_conflict'; end if;
   return to_jsonb(o);
 end if;
 if o.state<>'processing' then raise exception 'payment_not_started'; end if;
 if p_status in ('FAILED','CANCELED') then
   update public.championship_registration_operations set state='failed',square_payment_id=p_payment_id
   where id=o.id returning * into o;
   return to_jsonb(o);
 end if;
 first_player:=o.players_snapshot->0;
 -- Historical columns remain purchaser-level policy acceptance, never substitute
 -- for the individual player waiver/consent stored upon account claim.
 insert into public.invitational_registrations(
  championship_operation_id,registration_status,payment_status,registration_type,
  player_quantity,price_per_player_cents,total_amount_cents,currency,square_payment_id,square_receipt_url,
  primary_first_name,primary_last_name,primary_email,primary_phone,primary_city,primary_state,primary_shirt_size,additional_players,
  accepted_terms,accepted_refund_policy,accepted_waiver,accepted_rules,media_consent,
  policies_accepted_at,terms_version,refund_policy_version,waiver_version,rules_version,source
 ) values(o.id,'paid','completed',case when o.player_quantity=1 then 'Individual Player' else 'Group Purchase' end,
  o.player_quantity,o.price_per_player_cents,o.total_amount_cents,o.currency,p_payment_id,p_receipt_url,
  first_player->>'firstName',first_player->>'lastName',first_player->>'email',first_player->>'phone',first_player->>'city',
  first_player->>'state',first_player->>'shirtSize',o.players_snapshot-0,
  true,true,true,true,false,o.purchaser_accepted_at,o.policy_versions->>'terms',o.policy_versions->>'refund',
  o.policy_versions->>'waiver',o.policy_versions->>'rules',case when o.channel='native' then 'gallaspy-app' else 'thegallaspy.com' end)
 returning * into r;
 update public.championship_registration_operations
 set state='confirmed',square_payment_id=p_payment_id,registration_id=r.id
 where id=o.id returning * into o;
 return to_jsonb(o);
end $$;

-- Explicit self-claim. The server obtains user ID and email from a verified
-- Supabase Auth user, not from submitted JSON. Player IDs alone grant no access.
create function public.gallaspy_v44c_claim(
 p_player uuid,p_user uuid,p_verified_email text,p_versions jsonb,p_accepted boolean,p_media boolean
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare cp public.championship_players%rowtype; ro public.championship_registration_operations%rowtype;
begin
 if p_user is null or p_verified_email is null or p_accepted is distinct from true or p_media is null
 then raise exception 'invalid_claim'; end if;
 select p.* into cp from public.championship_players p
 join public.championship_registration_operations o on o.id=p.operation_id
 where p.id=p_player and p.email=p_verified_email and o.state='confirmed' for update of p;
 if not found then raise exception 'player_not_found'; end if;
 select * into ro from public.championship_registration_operations where id=cp.operation_id;
 if p_versions is distinct from ro.policy_versions then raise exception 'policy_version_changed'; end if;
 if cp.claimed_user_id is not null then
  if cp.claimed_user_id is distinct from p_user then raise exception 'player_not_found'; end if;
  return to_jsonb(cp);
 end if;
 update public.championship_players
 set claimed_user_id=p_user,player_policy_versions=p_versions,player_accepted_at=clock_timestamp(),media_consent=p_media
 where id=cp.id returning * into cp;
 return to_jsonb(cp);
end $$;

alter table public.championship_events enable row level security;
alter table public.championship_registration_operations enable row level security;
alter table public.championship_players enable row level security;
-- No browser/mobile access, including TRUNCATE. Only service role is allowed.
revoke all on public.championship_events,public.championship_registration_operations,public.championship_players from public,anon,authenticated,service_role;
grant select,insert,update on public.championship_events,public.championship_registration_operations,public.championship_players to service_role;
revoke all on public.invitational_registrations from public,anon,authenticated;
-- Keep current service_role permissions on the legacy compatibility table.
revoke execute on function public.gallaspy_v44c_guard_legacy() from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_price(timestamptz),public.gallaspy_v44c_quote(text) from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_reserve(text,uuid,text,uuid,text,jsonb,jsonb,boolean) from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_begin_payment(uuid,uuid,text,text) from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_observe_payment(uuid,text,text,integer,text,text,text) from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_finalize(uuid,text,text,integer,text,text,text,text,text) from public,anon,authenticated;
revoke execute on function public.gallaspy_v44c_claim(uuid,uuid,text,jsonb,boolean,boolean) from public,anon,authenticated;
grant execute on function public.gallaspy_v44c_guard_legacy(),public.gallaspy_v44c_price(timestamptz),public.gallaspy_v44c_quote(text),
 public.gallaspy_v44c_reserve(text,uuid,text,uuid,text,jsonb,jsonb,boolean),
 public.gallaspy_v44c_begin_payment(uuid,uuid,text,text),
 public.gallaspy_v44c_observe_payment(uuid,text,text,integer,text,text,text),
 public.gallaspy_v44c_finalize(uuid,text,text,integer,text,text,text,text,text),
 public.gallaspy_v44c_claim(uuid,uuid,text,jsonb,boolean,boolean) to service_role;
commit;
