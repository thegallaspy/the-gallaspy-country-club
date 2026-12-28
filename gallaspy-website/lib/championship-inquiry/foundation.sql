-- REVIEW ONLY. Apply after the existing sponsorship inquiry migration in isolated Supabase.
-- Never run on production before tests and operating workflow approval.
begin;
alter table public.gallaspy_sponsorship_inquiries
  add column if not exists native_user_id uuid,
  add column if not exists native_fingerprint text;
create unique index if not exists gallaspy_native_inquiry_replay_idx
  on public.gallaspy_sponsorship_inquiries(native_user_id,native_fingerprint)
  where native_user_id is not null;
create index if not exists gallaspy_native_inquiry_rate_idx
  on public.gallaspy_sponsorship_inquiries(native_user_id,created_at desc)
  where native_user_id is not null;

create or replace function public.gallaspy_native_inquiry_ready()
returns boolean language sql stable security invoker set search_path=''
as $$ select true $$;
revoke all on function public.gallaspy_native_inquiry_ready() from public, anon, authenticated;
grant execute on function public.gallaspy_native_inquiry_ready() to service_role;

create or replace function public.gallaspy_submit_native_inquiry(
 p_user_id uuid,p_fingerprint text,p_payload jsonb
) returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_ref text;
begin
 if p_user_id is null or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$'
  or jsonb_typeof(p_payload) is distinct from 'object'
  or p_payload->'contactConsent' is distinct from 'true'::jsonb then
  raise exception 'Invalid inquiry';
 end if;
 -- Serializes concurrent submits by the same identity in the transaction.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gallaspy-native-inquiry:'||p_user_id::text,0));
 select application_reference into v_ref
 from public.gallaspy_sponsorship_inquiries
 where native_user_id=p_user_id and native_fingerprint=p_fingerprint;
 if found then return jsonb_build_object('status','replayed','applicationReference',v_ref); end if;
 if (select count(*) from public.gallaspy_sponsorship_inquiries
  where native_user_id=p_user_id and created_at>=now()-interval '24 hours')>=3 then
  return jsonb_build_object('status','limited');
 end if;
 insert into public.gallaspy_sponsorship_inquiries(
  submission_key,event_code,company_name,contact_name,email,phone,website,industry,
  sponsorship_package,estimated_budget,partnership_type,proposed_activation,additional_information,
  preferred_contact_method,contact_consent,native_user_id,native_fingerprint
 ) values(
  gen_random_uuid(),'the-gallaspy-2027',p_payload->>'companyName',p_payload->>'contactName',
  p_payload->>'email',p_payload->>'phone',nullif(p_payload->>'website',''),p_payload->>'industry',
  p_payload->>'sponsorshipInterest',p_payload->>'estimatedBudget',p_payload->>'partnershipType',
  nullif(p_payload->>'proposedActivation',''),nullif(p_payload->>'message',''),
  p_payload->>'preferredContactMethod',true,p_user_id,p_fingerprint
 ) returning application_reference into v_ref;
 return jsonb_build_object('status','created','applicationReference',v_ref);
end $$;
revoke all on function public.gallaspy_submit_native_inquiry(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.gallaspy_submit_native_inquiry(uuid,text,jsonb) to service_role;
commit;
