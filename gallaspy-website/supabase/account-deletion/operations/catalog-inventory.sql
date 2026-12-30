-- Metadata only. Run against the isolated local Supabase database, never against production
-- without a separate authorization and reviewed read-only connection.
-- Does not read any account, email, payment, or stored object rows.
BEGIN TRANSACTION READ ONLY;
SET LOCAL statement_timeout = '15s';
SET LOCAL search_path = pg_catalog;
WITH relations AS (
  SELECT c.oid, n.nspname AS schema_name, c.relname AS table_name,
         c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced
  FROM pg_class c
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE c.relkind IN ('r','p')
    AND n.nspname <> 'information_schema'
    AND n.nspname !~ '^pg_'
), edges AS (
  SELECT s.schema_name||'.'||s.table_name AS source,
         t.schema_name||'.'||t.table_name AS target,
         con.conname AS name,
         CASE con.confdeltype WHEN 'a' THEN 'NO ACTION' WHEN 'r' THEN 'RESTRICT'
           WHEN 'c' THEN 'CASCADE' WHEN 'n' THEN 'SET NULL' WHEN 'd' THEN 'SET DEFAULT'
           ELSE 'UNKNOWN' END AS delete_action,
         ARRAY(SELECT a.attname FROM unnest(con.conkey) WITH ORDINALITY k(attnum,ord)
               JOIN pg_attribute a ON a.attrelid=con.conrelid AND a.attnum=k.attnum ORDER BY k.ord) AS source_columns,
         ARRAY(SELECT a.attname FROM unnest(con.confkey) WITH ORDINALITY k(attnum,ord)
               JOIN pg_attribute a ON a.attrelid=con.confrelid AND a.attnum=k.attnum ORDER BY k.ord) AS target_columns
  FROM pg_constraint con
  JOIN relations s ON s.oid=con.conrelid
  JOIN relations t ON t.oid=con.confrelid
  WHERE con.contype='f'
)
SELECT json_build_object(
  'catalogVersion',1,
  'relations',COALESCE((
    SELECT json_agg(json_build_object(
      'name',r.schema_name||'.'||r.table_name,
      'schema',r.schema_name,
      'rls',r.rls_enabled,
      'forceRls',r.rls_forced,
      'columns',COALESCE((SELECT json_agg(json_build_object(
        'name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'nullable',NOT a.attnotnull
      ) ORDER BY a.attnum) FROM pg_attribute a
      WHERE a.attrelid=r.oid AND a.attnum>0 AND NOT a.attisdropped),'[]'::json)
    ) ORDER BY r.schema_name,r.table_name) FROM relations r
  ),'[]'::json),
  'foreignKeys',COALESCE((
    SELECT json_agg(json_build_object(
      'source',source,'target',target,'name',name,'deleteAction',delete_action,
      'sourceColumns',source_columns,'targetColumns',target_columns
    ) ORDER BY source,target,name) FROM edges
  ),'[]'::json)
);
ROLLBACK;
