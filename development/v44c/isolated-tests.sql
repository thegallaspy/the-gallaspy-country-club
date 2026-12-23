-- Run ONLY on an isolated/disposable database with foundation.sql applied.
-- All fixtures are synthetic and rolled back. No Square calls.
\set ON_ERROR_STOP on
begin;
do $$
begin
 if exists(select 1 from public.invitational_registrations)
 or exists(select 1 from public.championship_registration_operations)
 or exists(select 1 from public.championship_events where registration_enabled)
 then raise exception 'Test requires a fresh disabled isolated database'; end if;
 if public.gallaspy_v44c_price('2027-02-02 04:59:59+00')<>10000
 or public.gallaspy_v44c_price('2027-02-02 05:00:00+00')<>15000
 or public.gallaspy_v44c_price('2027-05-02 03:59:59+00')<>15000
 or public.gallaspy_v44c_price('2027-05-02 04:00:00+00')<>20000
 or public.gallaspy_v44c_price('2027-06-02 04:00:00+00') is not null
 then raise exception 'Pricing boundary failed'; end if;
 if public.gallaspy_v44c_price(clock_timestamp()) is null then
  raise exception 'Transaction tests require isolated DB clock within configured registration dates';
 end if;
end $$;

-- Verify RLS and all effective table privileges including TRUNCATE.
do $$
declare role_name text; tbl text; privilege text; proc text;
begin
 foreach role_name in array array['anon','authenticated'] loop
  foreach tbl in array array['championship_events','championship_registration_operations','championship_players','invitational_registrations'] loop
   if not (select relrowsecurity from pg_class where oid=('public.'||tbl)::regclass) then
     raise exception 'RLS not enabled: %',tbl;
   end if;
   foreach privilege in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
    if has_table_privilege(role_name,'public.'||tbl,privilege) then
      raise exception 'Unexpected % % on %',role_name,privilege,tbl;
    end if;
   end loop;
  end loop;
  foreach proc in array array[
   'public.gallaspy_v44c_price(timestamptz)',
   'public.gallaspy_v44c_quote(text)',
   'public.gallaspy_v44c_reserve(text,uuid,text,uuid,text,jsonb,jsonb,boolean)',
   'public.gallaspy_v44c_begin_payment(uuid,uuid,text,text)',
   'public.gallaspy_v44c_observe_payment(uuid,text,text,integer,text,text,text)',
   'public.gallaspy_v44c_finalize(uuid,text,text,integer,text,text,text,text,text)',
   'public.gallaspy_v44c_claim(uuid,uuid,text,jsonb,boolean,boolean)'] loop
   if has_function_privilege(role_name,proc,'EXECUTE') then raise exception 'Public RPC exposure: %',proc; end if;
  end loop;
 end loop;
end $$;

set local role service_role;
do $$
declare
 uid uuid:='10000000-0000-4000-8000-000000000001';
 other_uid uuid:='10000000-0000-4000-8000-000000000002';
 k1 uuid:='20000000-0000-4000-8000-000000000001';
 k2 uuid:='20000000-0000-4000-8000-000000000002';
 k3 uuid:='20000000-0000-4000-8000-000000000003';
 vers jsonb:='{"terms":"test-t","refund":"test-r","waiver":"test-w","rules":"test-g"}';
 group4 jsonb:='[
 {"firstName":"Test","lastName":"One","email":"one@example.test","division":"mens"},
 {"firstName":"Test","lastName":"Two","email":"two@example.test","division":"womens"},
 {"firstName":"Test","lastName":"Three","email":"three@example.test","division":"mens"},
 {"firstName":"Test","lastName":"Four","email":"four@example.test","division":"womens"}]';
 single jsonb:='[{"firstName":"Test","lastName":"Five","email":"five@example.test","division":"mens"}]';
 o jsonb; again jsonb; b jsonb; paid jsonb; one_player uuid; oid1 uuid; oid2 uuid;
begin
 begin
  perform public.gallaspy_v44c_reserve('the-gallaspy-2027',uid,'buyer@example.test',k1,'native',group4,vers,true);
  raise exception 'expected registration_closed';
 exception when raise_exception then if sqlerrm<>'registration_closed' then raise; end if; end;
 update public.championship_events set capacity=4,registration_enabled=true,square_environment='sandbox',
  square_location_id='synthetic-test',policy_versions=vers where event_code='the-gallaspy-2027';
 o:=public.gallaspy_v44c_reserve('the-gallaspy-2027',uid,'buyer@example.test',k1,'native',group4,vers,true);
 oid1:=(o->>'id')::uuid;
 if (o->>'player_quantity')::integer<>4 or (o->>'total_amount_cents')::integer<>4*public.gallaspy_v44c_price(clock_timestamp())
 then raise exception 'group quote wrong'; end if;
 again:=public.gallaspy_v44c_reserve('the-gallaspy-2027',uid,'buyer@example.test',k1,'native',group4,vers,true);
 if again->>'id'<>o->>'id' then raise exception 'reservation idempotency failed'; end if;
 begin
  perform public.gallaspy_v44c_reserve('the-gallaspy-2027',uid,'buyer@example.test',k1,'native',single,vers,true);
  raise exception 'expected idempotency_conflict';
 exception when raise_exception then if sqlerrm<>'idempotency_conflict' then raise; end if; end;
 begin
  perform public.gallaspy_v44c_reserve('the-gallaspy-2027',other_uid,'other@example.test',k2,'website',single,vers,true);
  raise exception 'expected capacity_unavailable';
 exception when raise_exception then if sqlerrm<>'capacity_unavailable' then raise; end if; end;
 begin
  perform public.gallaspy_v44c_begin_payment(oid1,other_uid,'sandbox','synthetic-test');
  raise exception 'expected operation_not_found';
 exception when raise_exception then if sqlerrm<>'operation_not_found' then raise; end if; end;
 b:=public.gallaspy_v44c_begin_payment(oid1,uid,'sandbox','synthetic-test');
 if b->>'started'<>'true' then raise exception 'first payment start failed'; end if;
 b:=public.gallaspy_v44c_begin_payment(oid1,uid,'sandbox','synthetic-test');
 if b->>'started'<>'false' then raise exception 'duplicate payment start'; end if;
 -- A processing attempt remains reserved even after its original TTL.
 update public.championship_registration_operations set expires_at=clock_timestamp()-interval '1 second' where id=oid1;
 begin
  perform public.gallaspy_v44c_reserve('the-gallaspy-2027',other_uid,'other@example.test',k2,'website',single,vers,true);
  raise exception 'expected capacity_unavailable';
 exception when raise_exception then if sqlerrm<>'capacity_unavailable' then raise; end if; end;
 begin
  perform public.gallaspy_v44c_finalize(oid1,'fake-id',oid1::text,1,'USD','sandbox','synthetic-test','COMPLETED',null);
  raise exception 'expected payment_mismatch';
 exception when raise_exception then if sqlerrm<>'payment_mismatch' then raise; end if; end;
 perform public.gallaspy_v44c_observe_payment(oid1,'synthetic-completed',oid1::text,
  (o->>'total_amount_cents')::integer,'USD','sandbox','synthetic-test');
 if (select square_payment_id from public.championship_registration_operations where id=oid1)<>'synthetic-completed'
 then raise exception 'payment journal failed'; end if;
 paid:=public.gallaspy_v44c_finalize(oid1,'synthetic-completed',oid1::text,
  (o->>'total_amount_cents')::integer,'USD','sandbox','synthetic-test','COMPLETED',null);
 if paid->>'state'<>'confirmed' or (select count(*) from public.championship_players where operation_id=oid1)<>4
 or (select count(*) from public.invitational_registrations where championship_operation_id=oid1)<>1
 then raise exception 'atomic finalization failed'; end if;
 again:=public.gallaspy_v44c_finalize(oid1,'synthetic-completed',oid1::text,
  (o->>'total_amount_cents')::integer,'USD','sandbox','synthetic-test','COMPLETED',null);
 if paid->>'registration_id'<>again->>'registration_id' then raise exception 'duplicate finalization'; end if;
 select id into one_player from public.championship_players where operation_id=oid1 and player_position=1;
 begin
  perform public.gallaspy_v44c_claim(one_player,other_uid,'wrong@example.test',vers,true,false);
  raise exception 'expected player_not_found';
 exception when raise_exception then if sqlerrm<>'player_not_found' then raise; end if; end;
 perform public.gallaspy_v44c_claim(one_player,other_uid,'one@example.test',vers,true,false);
 if (select claimed_user_id from public.championship_players where id=one_player) is distinct from other_uid
 or (select count(*) from public.championship_players where operation_id=oid1 and claimed_user_id is not null)<>1
 then raise exception 'player credential isolation failed'; end if;
 -- Show duplicate golfer protection independently of capacity.
 update public.championship_events set capacity=5 where event_code='the-gallaspy-2027';
 begin
  perform public.gallaspy_v44c_reserve('the-gallaspy-2027',uid,'buyer@example.test',k2,'native',jsonb_build_array(group4->0),vers,true);
  raise exception 'expected player_already_reserved';
 exception when raise_exception then if sqlerrm<>'player_already_reserved' then raise; end if; end;
 o:=public.gallaspy_v44c_reserve('the-gallaspy-2027',other_uid,'other@example.test',k2,'website',single,vers,true);
 oid2:=(o->>'id')::uuid;
 update public.championship_registration_operations set expires_at=clock_timestamp()-interval '1 second' where id=oid2;
 o:=public.gallaspy_v44c_reserve('the-gallaspy-2027',other_uid,'other@example.test',k3,'website',single,vers,true);
 if (select state from public.championship_registration_operations where id=oid2)<>'expired'
   then raise exception 'expired reservation was not released'; end if;
 oid2:=(o->>'id')::uuid;
 perform public.gallaspy_v44c_begin_payment(oid2,other_uid,'sandbox','synthetic-test');
 paid:=public.gallaspy_v44c_finalize(oid2,'synthetic-failed',oid2::text,(o->>'total_amount_cents')::integer,'USD',
   'sandbox','synthetic-test','FAILED',null);
 if paid->>'state'<>'failed' then raise exception 'definitive failure did not release'; end if;
 if (select count(*) from public.invitational_registrations)<>1 then raise exception 'failed charge made paid record'; end if;
 -- Direct legacy writer blocked once gate on.
 begin
  insert into public.invitational_registrations(registration_type,player_quantity,price_per_player_cents,
   total_amount_cents,primary_first_name,primary_last_name,primary_email)
  values('Individual Player',1,10000,10000,'Synthetic','Legacy','legacy@example.test');
  raise exception 'expected championship_engine_required';
 exception when raise_exception then if sqlerrm<>'championship_engine_required' then raise; end if; end;
 raise notice 'PASS: group purchase, capacity, replay, payment verification, one-per-player credential, expiry, and legacy guard';
end $$;
reset role;
rollback;
