-- REVIEW ONLY. Apply after foundation and operator-workflow in isolated development.
-- Counts direct public, single-column UUID foreign keys to auth.users.id.
-- Does not read/return record values, delete data or authorize destruction.
begin;
create function public.gallaspy_deletion_case_inventory_v1(p_request uuid,p_operator uuid,p_lease uuid)
returns table(relation_name text,column_name text,delete_action text,matched_rows bigint,coverage text)
language plpgsql security invoker set search_path='' as $$
declare v_user uuid; f record; v_count bigint;
begin
  if current_user<>'service_role' or not exists(
    select 1 from pg_catalog.pg_roles where rolname=current_user and rolbypassrls
  ) then raise exception 'Case unavailable' using errcode='42501'; end if;
  -- The server adapter must additionally verify owner role and approved operator UUID.
  select r.user_id into v_user from public.gallaspy_account_deletion_requests r
   where r.id=p_request and r.status='processing' and r.operator_id=p_operator
     and r.lease_id=p_lease and r.lease_until>clock_timestamp();
  if not found or v_user=p_operator then raise exception 'Case unavailable' using errcode='42501'; end if;

  for f in
    select n.nspname::text as ns,t.relname::text as rel,a.attname::text as col,c.confdeltype as action
      from pg_catalog.pg_constraint c
      join pg_catalog.pg_class t on t.oid=c.conrelid
      join pg_catalog.pg_namespace n on n.oid=t.relnamespace
      join pg_catalog.pg_attribute a on a.attrelid=t.oid and a.attnum=c.conkey[1]
      join pg_catalog.pg_class target_table on target_table.oid=c.confrelid
      join pg_catalog.pg_namespace target_ns on target_ns.oid=target_table.relnamespace
      join pg_catalog.pg_attribute target on target.attrelid=c.confrelid and target.attnum=c.confkey[1]
      where c.contype='f' and target_ns.nspname='auth' and target_table.relname='users' and n.nspname='public'
        and cardinality(c.conkey)=1 and cardinality(c.confkey)=1
        and target.attname='id' and a.atttypid='uuid'::regtype and not a.attisdropped
      order by n.nspname,t.relname,a.attname,c.conname
  loop
    relation_name := f.ns||'.'||f.rel;
    column_name := f.col;
    delete_action := case f.action
      when 'a' then 'NO ACTION' when 'r' then 'RESTRICT' when 'c' then 'CASCADE'
      when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' else 'UNKNOWN' end;
    matched_rows:=null; coverage:='unreadable_requires_review';
    -- Identifiers are derived from the catalog and quoted; target UUID is a parameter.
    -- Only the counts are returned. Role restrictions must never be interpreted as zero.
    if pg_catalog.has_column_privilege(current_user,pg_catalog.format('%I.%I',f.ns,f.rel),f.col,'SELECT') then
      begin
        execute pg_catalog.format('select count(*) from %I.%I where %I=$1',f.ns,f.rel,f.col) into v_count using v_user;
        matched_rows:=v_count;
        coverage:='direct_fk_count_only';
      exception when insufficient_privilege then
        matched_rows:=null; coverage:='unreadable_requires_review';
      end;
    end if;
    return next;
  end loop;
end; $$;
revoke all on function public.gallaspy_deletion_case_inventory_v1(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallaspy_deletion_case_inventory_v1(uuid,uuid,uuid) to service_role;
commit;
