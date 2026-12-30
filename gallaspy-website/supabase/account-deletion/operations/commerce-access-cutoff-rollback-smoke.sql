-- Append after fixture, deletion foundation, shared cutoff and commerce cutoff.
-- No live users, orders, payments, rewards balances or email are used.
do $$ begin
 if has_function_privilege('anon','public.gallaspy_redeem_native_apparel_checkout_v1(text)','execute') or
 has_function_privilege('authenticated','public.gallaspy_prepare_native_apparel_payment_v1(text,jsonb,text,jsonb,jsonb,integer)','execute') or
 has_function_privilege('authenticated','public.gallaspy_prepare_rewards_apparel_payment_v1(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer)','execute') or
 not has_function_privilege('service_role','public.gallaspy_prepare_native_apparel_payment_v1(text,jsonb,text,jsonb,jsonb,integer)','execute')
 then raise exception 'Unsafe wrapper grants'; end if;
 if gallaspy_account_access.checkout_owner_active_v1('00000000-0000-4000-8000-000000000001') is distinct from false then raise exception 'Unknown Auth owner allowed'; end if;
end $$;

-- Substitute only the synthetic user registry (the actual helper above denied
-- a nonexistent Auth user). Preserve the exact deadline/completed logic.
-- SQL's nullable boolean is not an access grant; real helper is strictly false
-- for null. Make the synthetic identity predicate likewise strict.
create or replace function gallaspy_account_access.checkout_owner_active_v1(p_user uuid)
returns boolean language sql volatile security invoker set search_path='' as $$
 select p_user is not null and p_user in ('00000000-0000-4000-8000-000000000001'::uuid,
                   '00000000-0000-4000-8000-000000000002'::uuid,
                   '00000000-0000-4000-8000-000000000003'::uuid,
                   '00000000-0000-4000-8000-000000000004'::uuid)
 and not exists(select 1 from public.gallaspy_account_deletion_requests r where r.user_id=p_user
 and (r.status='completed' or r.due_at<=clock_timestamp()));
$$;
insert into public.gallaspy_account_deletion_requests(user_id,status,requested_at,due_at,completed_at)
values
 ('00000000-0000-4000-8000-000000000002','requested',statement_timestamp()-interval '6 days',statement_timestamp()+interval '1 day',null),
 ('00000000-0000-4000-8000-000000000003','requested',statement_timestamp()-interval '7 days',statement_timestamp(),null),
 ('00000000-0000-4000-8000-000000000004','completed',statement_timestamp()-interval '6 days',statement_timestamp()+interval '1 day',statement_timestamp());

insert into public.native_apparel_checkout_sessions(token_hash,items,user_id) values
 ('guest','[{"slug":"test","size":"M","quantity":1}]',null),
 ('active','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000001'),
 ('grace','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000002'),
 ('closed','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000003'),
 ('completed-early','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000004'),
 ('deleted-owner','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000001'),
 ('rewards-grace','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000002'),
 ('rewards-guest','[{"slug":"test","size":"M","quantity":1}]',null),
 ('mismatch','[{"slug":"test","size":"M","quantity":1}]','00000000-0000-4000-8000-000000000001');
update public.native_apparel_checkout_sessions set user_id=null,account_bound=false where token_hash='deleted-owner';
do $$ begin
 if not (select account_bound from public.native_apparel_checkout_sessions where token_hash='deleted-owner') then raise exception 'Deleted owner became guest'; end if;
 if not (select account_bound from public.native_apparel_checkout_sessions where token_hash='preexisting-owner') then raise exception 'Existing owner not backfilled'; end if;
end $$;

set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
-- Test the actual service-role insert path (checkout capability issuance).
insert into public.native_apparel_checkout_sessions(token_hash,items,user_id) values ('issued-by-service','[]','00000000-0000-4000-8000-000000000001');
do $$
declare
 c record; h text;
 cart jsonb:='[{"slug":"test","size":"M","quantity":1}]';
 orderitems jsonb:='[{"test":true}]';
 payload jsonb;
begin
 for h in select unnest(array['guest','active','grace']) loop
   select * into c from public.gallaspy_redeem_native_apparel_checkout_v1(h);
   if c.claim_status<>'ready' or c.items<>cart then raise exception 'Eligible redeem rejected: %',h; end if;
 end loop;
 for h in select unnest(array['closed','completed-early','deleted-owner']) loop
   select * into c from public.gallaspy_redeem_native_apparel_checkout_v1(h);
   if c.claim_status<>'account_closed' or c.items is not null then raise exception 'Closed redeem allowed: %',h; end if;
   payload:=jsonb_build_object('order_reference',h,'subtotal_cents',1000,'shipping_cents',0,'tax_cents',0,'total_cents',1000);
   select * into c from public.gallaspy_prepare_native_apparel_payment_v1(h,cart,h,payload,orderitems,1000);
   if c.claimed or c.attempt_id is not null or c.claim_status<>'account_closed' then raise exception 'Closed payment allowed: %',h; end if;
 end loop;
 for h in select unnest(array['guest','active','grace']) loop
   payload:=jsonb_build_object('order_reference',h,'subtotal_cents',1000,'shipping_cents',0,'tax_cents',0,'total_cents',1000);
   select * into c from public.gallaspy_prepare_native_apparel_payment_v1(h,cart,h,payload,orderitems,1000);
   if not c.claimed or c.attempt_id is null or c.claim_status<>'processing' then raise exception 'Eligible preparation rejected: %',h; end if;
   select * into c from public.gallaspy_prepare_native_apparel_payment_v1(h,cart,h,payload,orderitems,1000);
   if c.claimed or c.claim_status<>'processing' then raise exception 'Replay allowed: %',h; end if;
 end loop;
 payload:='{"order_reference":"test-rewards","subtotal_cents":1000,"shipping_cents":0,"tax_cents":0,"total_cents":500}';
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1('closed',null,null,500,cart,'test-rewards',payload,orderitems,500);
 if c.claimed or c.claim_status<>'account_closed' then raise exception 'Closed rewards allowed'; end if;
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1('rewards-guest',null,null,500,cart,'test-rewards',payload,orderitems,500);
 if c.claimed or c.claim_status<>'owner_required' then raise exception 'Guest rewards allowed'; end if;
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1('mismatch',null,'00000000-0000-4000-8000-000000000002',500,cart,'test-rewards',payload,orderitems,500);
 if c.claimed or c.claim_status<>'owner_mismatch' then raise exception 'Wrong-owner rewards allowed'; end if;
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1('rewards-grace',null,null,500,cart,'test-rewards',payload,orderitems,500);
 if not c.claimed or c.claim_status<>'rewards_reserved' then raise exception 'Grace rewards rejected'; end if;
 payload:='{"order_reference":"web-rewards","subtotal_cents":1000,"shipping_cents":0,"tax_cents":0,"total_cents":500}';
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1(null,'00000000-0000-4000-9000-000000000001','00000000-0000-4000-8000-000000000003',500,null,'web-rewards',payload,orderitems,500);
 if c.claimed or c.claim_status<>'account_closed' then raise exception 'Closed web rewards allowed'; end if;
 select * into c from public.gallaspy_prepare_rewards_apparel_payment_v1(null,'00000000-0000-4000-9000-000000000001','00000000-0000-4000-8000-000000000001',500,null,'web-rewards',payload,orderitems,500);
 if not c.claimed or c.claim_status<>'rewards_reserved' then raise exception 'Active web rewards rejected'; end if;
end $$;
reset role;
do $$ begin
 if not (select account_bound from public.native_apparel_checkout_sessions where token_hash='issued-by-service') then raise exception 'Service-issued owner not marked'; end if;
 if (select count(*) from public.apparel_payment_attempts)<>5 then raise exception 'Denied or replayed payment created an attempt'; end if;
 if (select count(*) from public.gallaspy_points_ledger)<>2 then raise exception 'Denied rewards touched ledger'; end if;
 if exists(select 1 from public.native_apparel_checkout_sessions where token_hash in ('closed','deleted-owner','completed-early','rewards-guest','mismatch') and payment_state<>'ready') then raise exception 'Denied session state mutated'; end if;
end $$;
select 'PASS: guest purchase, grace purchase, expired/erased owner, replay, rewards owner isolation, service grants, payment attempts and ledger' as result;
