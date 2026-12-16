-- Solo metadatos. No modifica datos ni devuelve registros personales.
with checks as (
  select 'Tabla y RLS · ' || t.name as control,
    coalesce(c.relrowsecurity,false) and exists (
      select 1 from pg_policies p where p.schemaname='public' and p.tablename=t.name
    ) as ok
  from (values ('trash_batches'),('clients'),('projects'),('time_entries'),('active_timers')) t(name)
  left join pg_class c on c.oid=to_regclass('public.'||t.name)
  union all
  select 'Columna · '||t.tab||'.'||t.col, exists (
    select 1 from information_schema.columns c where c.table_schema='public'
      and c.table_name=t.tab and c.column_name=t.col
  ) from (values ('clients','trash_id'),('projects','trash_id'),('time_entries','trash_id'),('time_entries','timer_group_id'),('active_timers','pending_days'),
    ('active_timers','timer_zone'),('active_timers','timer_group_id')) t(tab,col)
  union all
  select 'Realtime · active_timers', exists (
    select 1 from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='active_timers')
  union all
  select 'Función y permisos · '||t.signature, coalesce(
    md5(regexp_replace(p.prosrc,'[[:space:]]','','g'))=t.expected
    and has_function_privilege('authenticated',p.oid,'EXECUTE')
    and not has_function_privilege('anon',p.oid,'EXECUTE'),false)
  from (values ('get_active_timer()','f289d5fb9e97d54379a6018717ea6dcf'),
     ('change_active_timer(text,uuid,bigint,text,uuid,uuid,text)','268402a98ae586ede3626457553da488')
  ) t(signature,expected)
  left join pg_proc p on p.oid=to_regprocedure('public.'||t.signature)
  union all
  select 'Una sola versión de change_active_timer', count(*)=1 from pg_proc
    where pronamespace='public'::regnamespace and proname='change_active_timer'
)
select control, case when ok then 'OK' else 'REVISAR' end as resultado
from checks order by resultado desc,control;
