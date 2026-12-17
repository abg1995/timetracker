alter table public.projects
  add column fixed_cents integer check(fixed_cents between 1 and 999999999),
  add column hour_units integer check(hour_units between 1 and 999999999),
  add column received_cents integer check(received_cents between 0 and 999999999),
  add column scope_text text check(length(scope_text)<=1000);
comment on column public.projects.hour_units is 'Hundredths of an hour. Without fixed_cents the quote uses project rate times hours.';

create table public.business_profiles(
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null, brand text not null, email text not null,
  phone text not null, website text not null, emblem boolean not null
);
alter table public.business_profiles enable row level security;
revoke all on public.business_profiles from public,anon,authenticated;
grant select,insert,update on public.business_profiles to authenticated;
create policy own_profile on public.business_profiles for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create function public.project_usage() returns table(project_id uuid, ms numeric, cents numeric)
language sql stable security invoker set search_path='' as $$
  select e.project_id,coalesce(sum(e.duration_ms),0),
    coalesce(sum(round(e.duration_ms::numeric * e.rate_cents / 3600000)),0)
  from public.time_entries e where e.user_id=(select auth.uid()) and e.trash_id is null
    and e.project_id is not null group by e.project_id
$$;
revoke all on function public.project_usage() from public,anon;
grant execute on function public.project_usage() to authenticated;

create or replace function public.tracker_recover(payload jsonb, confirmation text default null) returns jsonb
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
    insert into public.projects(id,user_id,created_at,name,color,client_id,is_archived,is_favorite,rate_cents,fixed_cents,hour_units,received_cents,scope_text)
      select id,u,created_at,name,color,client_id,is_archived,is_favorite,rate_cents,fixed_cents,hour_units,received_cents,scope_text from unnest(ps);
    insert into public.time_entries(id,user_id,created_at,task,project_id,start_time,end_time,duration_ms,timer_group_id,rate_cents)
      select id,u,created_at,task,project_id,start_time,end_time,duration_ms,timer_group_id,rate_cents from unnest(es);
  end if;
  return jsonb_build_object('token',token,'clients',cardinality(cs),'projects',cardinality(ps),'entries',cardinality(es),'warnings',warnings,
    'skipped',jsonb_array_length(payload->'clients')+jsonb_array_length(payload->'projects')+jsonb_array_length(payload->'time_entries')
      -cardinality(cs)-cardinality(ps)-cardinality(es));
end $$;
