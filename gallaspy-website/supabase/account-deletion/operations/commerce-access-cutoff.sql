-- REVIEW ONLY. Not a production migration. Requires foundation and shared cutoff.
-- Preserve existing financial processing, recovery and refund functions.
begin;

-- A deleted Auth user is currently SET NULL by the foreign key. Persist the
-- original distinction between an account-bound capability and a guest one.
alter table public.native_apparel_checkout_sessions
  add column account_bound boolean not null default false;
update public.native_apparel_checkout_sessions set account_bound=true where user_id is not null;

create function gallaspy_account_access.preserve_checkout_owner_v1()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if TG_OP='UPDATE' then
    if old.account_bound and new.user_id is not null and new.user_id is distinct from old.user_id then
      raise exception 'Checkout owner cannot be reassigned';
    end if;
    new.account_bound := old.account_bound or new.account_bound or new.user_id is not null;
  else
    new.account_bound := new.account_bound or new.user_id is not null;
  end if;
  return new;
end $$;
revoke all on function gallaspy_account_access.preserve_checkout_owner_v1() from public,anon,authenticated,service_role;
create trigger gallaspy_preserve_checkout_owner_v1
before insert or update of user_id,account_bound on public.native_apparel_checkout_sessions
for each row execute function gallaspy_account_access.preserve_checkout_owner_v1();

-- Only internal, owner-executed functions can use these helpers.
-- Evaluate the time after the checkout row lock is obtained.
create function gallaspy_account_access.checkout_owner_active_v1(p_user uuid)
returns boolean language sql volatile security invoker set search_path='' as $$
  select p_user is not null and exists(
    select 1 from auth.users u where u.id=p_user and u.deleted_at is null
    and (u.banned_until is null or u.banned_until<=clock_timestamp())
    and u.is_anonymous is false
  ) and not exists(
    select 1 from public.gallaspy_account_deletion_requests r where r.user_id=p_user
    and (r.status='completed' or r.due_at<=clock_timestamp())
  );
$$;
revoke all on function gallaspy_account_access.checkout_owner_active_v1(uuid) from public,anon,authenticated,service_role;

create function gallaspy_account_access.native_checkout_status_v1(p_hash text,p_require_owner boolean,p_expected_user uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare s public.native_apparel_checkout_sessions%rowtype;
begin
  select * into s from public.native_apparel_checkout_sessions where token_hash=p_hash for update;
  if not found then return 'not_found'; end if;
  if s.payment_state<>'ready' then return s.payment_state; end if;
  if s.consumed_at is not null then return 'consumed'; end if;
  if s.expires_at<=clock_timestamp() then return 'expired'; end if;
  if s.account_bound or s.user_id is not null then
    if gallaspy_account_access.checkout_owner_active_v1(s.user_id) is distinct from true then return 'account_closed'; end if;
    if p_expected_user is not null and p_expected_user is distinct from s.user_id then return 'owner_mismatch'; end if;
  elsif p_require_owner or p_expected_user is not null then
    return 'owner_required';
  end if;
  return 'ready';
end $$;
revoke all on function gallaspy_account_access.native_checkout_status_v1(text,boolean,uuid) from public,anon,authenticated,service_role;

-- Do not return the user_id or owner marker to the caller.
create function public.gallaspy_redeem_native_apparel_checkout_v1(p_token_hash text)
returns table(claim_status text,items jsonb)
language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Unauthorized checkout'; end if;
  v_status:=gallaspy_account_access.native_checkout_status_v1(p_token_hash,false,null);
  if v_status<>'ready' then return query select v_status,null::jsonb; return; end if;
  return query select 'ready'::text,s.items from public.native_apparel_checkout_sessions s where s.token_hash=p_token_hash;
end $$;

-- The existing payment RPCs remain the authority on cart, price, state,
-- idempotency, order preparation and rewards. The lock stays held during
-- delegation, so the existing preparation is atomic with the authorization.
create function public.gallaspy_prepare_native_apparel_payment_v1(
  p_token_hash text,p_items jsonb,p_order_reference text,p_order_payload jsonb,p_order_items jsonb,p_amount_cents integer
) returns table(claimed boolean,attempt_id uuid,claim_status text)
language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Unauthorized checkout'; end if;
  v_status:=gallaspy_account_access.native_checkout_status_v1(p_token_hash,false,null);
  if v_status<>'ready' then return query select false,null::uuid,v_status; return; end if;
  return query select c.claimed,c.attempt_id,c.claim_status from public.prepare_native_apparel_payment(
    p_token_hash,p_items,p_order_reference,p_order_payload,p_order_items,p_amount_cents
  ) c;
end $$;

create function public.gallaspy_prepare_rewards_apparel_payment_v1(
  p_native_token_hash text,p_website_checkout_id uuid,p_user_id uuid,p_points integer,p_items jsonb,
  p_order_reference text,p_order_payload jsonb,p_order_items jsonb,p_amount_cents integer
) returns table(claimed boolean,attempt_id uuid,claim_status text)
language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Unauthorized checkout'; end if;
  if nullif(trim(p_native_token_hash),'') is not null and p_website_checkout_id is null then
    v_status:=gallaspy_account_access.native_checkout_status_v1(p_native_token_hash,true,p_user_id);
  elsif nullif(trim(p_native_token_hash),'') is null and p_website_checkout_id is not null then
    if gallaspy_account_access.checkout_owner_active_v1(p_user_id) then v_status:='ready';
    else v_status:='account_closed'; end if;
  else v_status:='invalid_channel'; end if;
  if v_status<>'ready' then return query select false,null::uuid,v_status; return; end if;
  return query select c.claimed,c.attempt_id,c.claim_status from public.prepare_rewards_apparel_payment(
    p_native_token_hash,p_website_checkout_id,p_user_id,p_points,p_items,p_order_reference,p_order_payload,p_order_items,p_amount_cents
  ) c;
end $$;

revoke all on function public.gallaspy_redeem_native_apparel_checkout_v1(text) from public,anon,authenticated,service_role;
revoke all on function public.gallaspy_prepare_native_apparel_payment_v1(text,jsonb,text,jsonb,jsonb,integer) from public,anon,authenticated,service_role;
revoke all on function public.gallaspy_prepare_rewards_apparel_payment_v1(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallaspy_redeem_native_apparel_checkout_v1(text) to service_role;
grant execute on function public.gallaspy_prepare_native_apparel_payment_v1(text,jsonb,text,jsonb,jsonb,integer) to service_role;
grant execute on function public.gallaspy_prepare_rewards_apparel_payment_v1(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer) to service_role;
commit;
