-- Only live records. Both functions run with the caller's RLS permissions.
create function public.tracker_snapshot() returns jsonb
language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Inicia sesión'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,120));
  if exists(select from public.active_timers where user_id=u and not stopped) then
    raise exception 'Detén el cronómetro antes de hacer o restaurar una copia';
  end if;
  return jsonb_build_object('format','tracker-1','owner',u,
    'clients',coalesce((select jsonb_agg(c order by id) from public.clients c where user_id=u and trash_id is null),'[]'),
    'projects',coalesce((select jsonb_agg(p order by id) from public.projects p where user_id=u and trash_id is null),'[]'),
    'time_entries',coalesce((select jsonb_agg(e order by id) from public.time_entries e where user_id=u and trash_id is null),'[]'));
end $$;

create function public.tracker_recover(payload jsonb, confirmation text default null) returns jsonb
language plpgsql security invoker set search_path='' set timezone='UTC' as $$
declare
  u uuid := auth.uid();
  current_data jsonb := public.tracker_snapshot();
  token text := md5(current_data::text || payload::text);
  k text;
  cs public.clients[];
  ps public.projects[];
  es public.time_entries[];
  warnings integer;
begin
  if payload->>'format' is distinct from 'tracker-1' or payload->>'owner' is distinct from u::text then
    raise exception 'Formato o cuenta incorrectos';
  end if;
  foreach k in array array['clients','projects','time_entries'] loop
    if jsonb_typeof(payload->k) is distinct from 'array' or exists(
      select from jsonb_array_elements(payload->k) a
      where a->>'user_id' is distinct from u::text or a->>'trash_id' is not null
    ) or (select count(distinct (a->>'id')::uuid) from jsonb_array_elements(payload->k) a) <> jsonb_array_length(payload->k)
    then raise exception 'Copia incompleta o con identificadores duplicados'; end if;
  end loop;
  select array(select c from jsonb_populate_recordset(null::public.clients,payload->'clients') c
    where not exists(select from public.clients x where x.id=c.id and x.user_id=u)) into cs;
  select array(select p from jsonb_populate_recordset(null::public.projects,payload->'projects') p
    where not exists(select from public.projects x where x.id=p.id and x.user_id=u)
    and (p.client_id is null or exists(select from public.clients x where x.id=p.client_id and x.user_id=u and x.trash_id is null)
      or exists(select from unnest(cs) x where x.id=p.client_id))) into ps;
  select array(select e from jsonb_populate_recordset(null::public.time_entries,payload->'time_entries') e
    where not exists(select from public.time_entries x where x.user_id=u and
      (x.id=e.id or (x.start_time=e.start_time and x.task is not distinct from e.task and x.project_id is not distinct from e.project_id)))
    and (e.project_id is null or exists(select from public.projects x where x.id=e.project_id and x.user_id=u and x.trash_id is null)
      or exists(select from unnest(ps) x where x.id=e.project_id))) into es;
  if exists(select from unnest(es) e where e.task is null or e.start_time is null or e.end_time is null or e.end_time<e.start_time or e.duration_ms is null or e.duration_ms<0)
    or exists(select from unnest(es) e group by task,project_id,start_time having count(*)>1)
    then raise exception 'Sesiones incompletas o repetidas'; end if;
  if exists(select from unnest(cs) c where c.name is null) or exists(select from unnest(ps) p where p.name is null)
    then raise exception 'Faltan nombres de clientes o proyectos'; end if;
  select count(*) into warnings from unnest(es) e where exists(
    select from public.time_entries x where x.user_id=u and x.trash_id is null and x.start_time<e.end_time and x.end_time>e.start_time)
    or exists(select from unnest(es) y where y.id<>e.id and y.start_time<e.end_time and y.end_time>e.start_time);
  token := md5(token || to_jsonb(cs)::text || to_jsonb(ps)::text || to_jsonb(es)::text);
  if confirmation is not null and confirmation <> token then raise exception 'Datos cambiados. Repite la vista previa'; end if;
  if confirmation is not null then
    insert into public.clients(id,user_id,created_at,name,address,email,notes,currency)
      select id,u,created_at,name,address,email,notes,currency from unnest(cs);
    insert into public.projects(id,user_id,created_at,name,color,client_id,is_archived,is_favorite)
      select id,u,created_at,name,color,client_id,is_archived,is_favorite from unnest(ps);
    insert into public.time_entries(id,user_id,created_at,task,project_id,start_time,end_time,duration_ms,timer_group_id)
      select id,u,created_at,task,project_id,start_time,end_time,duration_ms,timer_group_id from unnest(es);
  end if;
  return jsonb_build_object('token',token,'clients',cardinality(cs),'projects',cardinality(ps),'entries',cardinality(es),'warnings',warnings,
    'skipped',jsonb_array_length(payload->'clients')+jsonb_array_length(payload->'projects')+jsonb_array_length(payload->'time_entries')
      -cardinality(cs)-cardinality(ps)-cardinality(es));
end $$;
revoke all on function public.tracker_snapshot(),public.tracker_recover(jsonb,text) from public,anon;
grant execute on function public.tracker_snapshot(),public.tracker_recover(jsonb,text) to authenticated;
