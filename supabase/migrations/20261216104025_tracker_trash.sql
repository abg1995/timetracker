-- All existing rows remain active. Never replay the older timer migrations on production.
do $check$
begin
  if not exists (select from pg_proc where oid=to_regprocedure('public.change_active_timer(text,uuid,bigint,text,uuid,uuid,text)')
    and md5(regexp_replace(prosrc,'[[:space:]]','','g'))='fa14608290c3a4bb0de4413c8a43c370') then
    raise exception 'Unexpected timer version. Check the existing migration first.';
  end if;
end;
$check$;

create table public.trash_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check(kind in ('clients','projects','task','time_entries')),
  label text not null,
  deleted_at timestamptz not null default now(),
  unique (id,user_id)
);
alter table public.trash_batches enable row level security;
revoke all on public.trash_batches from public,anon,authenticated;
grant select on public.trash_batches to authenticated;
create policy read_own_trash on public.trash_batches for select to authenticated using (user_id=(select auth.uid()));

alter table public.clients add column trash_id uuid, add foreign key (trash_id,user_id) references public.trash_batches(id,user_id);
create index clients_trash on public.clients(trash_id) where trash_id is not null;
alter table public.projects add column trash_id uuid, add foreign key (trash_id,user_id) references public.trash_batches(id,user_id);
create index projects_trash on public.projects(trash_id) where trash_id is not null;
alter table public.time_entries add column trash_id uuid, add foreign key (trash_id,user_id) references public.trash_batches(id,user_id);
create index time_entries_trash on public.time_entries(trash_id) where trash_id is not null;

-- Ordinary API writes cannot bypass the batch operation or modify trashed items.
create policy live_projects_only on public.projects as restrictive for update to authenticated
  using (trash_id is null) with check (trash_id is null);
create policy live_clients_only on public.clients as restrictive for update to authenticated
  using (trash_id is null) with check (trash_id is null);
create policy live_entries_only on public.time_entries as restrictive for update to authenticated
  using (trash_id is null) with check (trash_id is null);
create policy new_clients_active on public.clients as restrictive for insert to authenticated
  with check (trash_id is null);
create policy new_projects_active on public.projects as restrictive for insert to authenticated
  with check (trash_id is null and (client_id is null or exists (
    select from public.clients c where c.id=client_id and c.user_id=auth.uid() and c.trash_id is null)));
create policy new_entries_active on public.time_entries as restrictive for insert to authenticated
  with check (trash_id is null and (project_id is null or exists (
    select from public.projects p where p.id=project_id and p.user_id=auth.uid() and p.trash_id is null)));

create function public.tracker_trash(p_action text, p_id uuid, p_kind text default null)
returns void language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid();
  batch uuid;
  title text;
  grp uuid;
begin
  if u is null then raise exception 'Inicia sesión'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 120));
  if p_action='move' then
    if p_kind='clients' then
      select name into title from public.clients where id=p_id and user_id=u and trash_id is null for update;
    elsif p_kind='projects' then
      select name into title from public.projects where id=p_id and user_id=u and trash_id is null for update;
    elsif p_kind in ('task','time_entries') then
      select task,coalesce(timer_group_id,id) into title,grp from public.time_entries
        where id=p_id and user_id=u and trash_id is null for update;
    end if;
    if title is null then raise exception 'Elemento no disponible'; end if;
    insert into public.trash_batches(user_id,kind,label) values(u,p_kind,title) returning id into batch;
    if p_kind='clients' then
      update public.clients set trash_id=batch where user_id=u and id=p_id;
    end if;
    update public.projects set trash_id=batch where user_id=u and trash_id is null and
      ((p_kind='projects' and id=p_id) or (p_kind='clients' and client_id=p_id));
    update public.time_entries set trash_id=batch where user_id=u and trash_id is null and
      ((p_kind='time_entries' and id=p_id) or (p_kind='task' and coalesce(timer_group_id,id)=grp)
       or project_id in (select id from public.projects where user_id=u and trash_id=batch));
  else
    select id into batch from public.trash_batches where id=p_id and user_id=u for update;
    if batch is null or p_action is null or p_action not in ('restore','purge') then
      raise exception 'Elemento no disponible';
    end if;
  end if;
  if exists (select from public.active_timers a where a.user_id=u and not a.stopped and (
    exists (select from public.projects p where p.user_id=u and p.trash_id=batch and p.id=a.project_id)
    or exists (select from public.time_entries e where e.user_id=u and e.trash_id=batch
      and coalesce(e.timer_group_id,e.id)=a.timer_group_id)
  )) then raise exception 'Detén primero el cronómetro de esta tarea'; end if;
  if p_action='restore' then
    if exists (select from public.projects p join public.clients c on p.client_id=c.id
       where p.trash_id=batch and p.user_id=u and c.trash_id<>batch)
    or exists (select from public.time_entries e join public.projects p on e.project_id=p.id
       where e.trash_id=batch and e.user_id=u and p.trash_id<>batch)
    then raise exception 'Restaura primero el cliente o proyecto asociado'; end if;
    update public.clients set trash_id=null where user_id=u and trash_id=batch;
    update public.projects set trash_id=null where user_id=u and trash_id=batch;
    update public.time_entries set trash_id=null where user_id=u and trash_id=batch;
  elsif p_action='purge' then
    delete from public.time_entries where user_id=u and trash_id=batch;
    delete from public.projects where user_id=u and trash_id=batch;
    delete from public.clients where user_id=u and trash_id=batch;
  end if;
  if p_action in ('purge','restore') then
    delete from public.trash_batches where user_id=u and id=batch;
  end if;
end;
$$;
revoke all on function public.tracker_trash(text,uuid,text) from public,anon;
grant execute on function public.tracker_trash(text,uuid,text) to authenticated;

create or replace function public.change_active_timer(
  p_action text,
  p_session_id uuid default null,
  p_revision bigint default null,
  p_task text default null,
  p_project_id uuid default null,
  p_entry_id uuid default null,
  p_zone text default 'UTC'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  timer public.active_timers%rowtype;
  entry public.time_entries%rowtype;
  now_at timestamptz;
  duration_ bigint := 0;
  group_ uuid := gen_random_uuid();
  segment_ms bigint := 0;
  cursor_at timestamptz;
  boundary_at timestamptz;
  day_key text;
  days_ jsonb;
  piece_ms bigint;
  before_ms bigint := 0;
begin
  if owner_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 120));
  if p_action = 'start' then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then
      raise exception 'Zona horaria desconocida';
    end if;
    now_at := clock_timestamp();
    if p_entry_id is not null then
      select * into entry from public.time_entries
        where id = p_entry_id and user_id = owner_id and trash_id is null;
      if not found then
        raise exception 'El registro ya no está disponible';
      end if;
      group_ := coalesce(entry.timer_group_id, entry.id);
      select coalesce(sum(duration_ms), 0) into duration_
        from public.time_entries
        where user_id = owner_id and trash_id is null and coalesce(timer_group_id, id) = group_;
      p_task := entry.task;
      p_project_id := entry.project_id;
    end if;

    if nullif(btrim(p_task), '') is null then
      raise exception 'Escribe la tarea primero';
    end if;
    if p_project_id is not null and not exists (
      select 1 from public.projects where id = p_project_id and user_id = owner_id and trash_id is null
    ) then
      raise exception 'El proyecto ya no está disponible';
    end if;

    insert into public.active_timers as active
      (user_id, session_id, task, project_id, entry_id, started_at, running_since, accumulated_ms, timer_group_id, timer_zone)
    values
      (owner_id, gen_random_uuid(), p_task, p_project_id, p_entry_id,
       now_at, now_at, greatest(0, duration_), group_, p_zone)
    on conflict (user_id) do update
      set pending_days = '{}', timer_zone = excluded.timer_zone, timer_group_id = excluded.timer_group_id, session_id = excluded.session_id, revision = active.revision + 1,
          task = excluded.task, project_id = excluded.project_id, entry_id = excluded.entry_id,
          started_at = excluded.started_at, running_since = excluded.running_since,
          accumulated_ms = excluded.accumulated_ms, stopped = false
      where active.stopped;
    if not found then
      raise exception 'Ya hay un cronómetro activo en tu cuenta';
    end if;
    return;
  end if;

  select * into timer from public.active_timers
    where user_id = owner_id for update;
  if not found or timer.session_id is distinct from p_session_id then
    raise exception 'La sesión ha cambiado en otro dispositivo';
  end if;
  if timer.stopped and p_action = 'stop' then
    return;
  end if;
  if timer.stopped or timer.revision is distinct from p_revision then
    raise exception 'La sesión ha cambiado en otro dispositivo';
  end if;

  now_at := clock_timestamp();
  duration_ := timer.accumulated_ms;
  if timer.running_since is not null then
    segment_ms := greatest(0, floor(extract(epoch from (now_at - timer.running_since)) * 1000)::bigint);
    duration_ := duration_ + segment_ms;
  end if;

  -- Pausing only updates the active timer. Split active time at local midnight.
  days_ := timer.pending_days;
  cursor_at := timer.running_since;
  while cursor_at < now_at and before_ms < segment_ms loop
    day_key := to_char(cursor_at at time zone timer.timer_zone, 'YYYY-MM-DD');
    boundary_at := least(now_at,
      (((cursor_at at time zone timer.timer_zone)::date + 1)::timestamp at time zone timer.timer_zone));
    if boundary_at <= cursor_at then raise exception 'Error al calcular el final del día'; end if;
    piece_ms := floor(extract(epoch from (boundary_at - timer.running_since)) * 1000)::bigint - before_ms;
    if piece_ms > 0 then
      days_ := jsonb_set(days_, array[day_key], jsonb_build_object(
        'first', coalesce((days_->day_key->>'first')::timestamptz, cursor_at),
        'last', boundary_at,
        'ms', coalesce((days_->day_key->>'ms')::bigint, 0) + piece_ms));
    end if;
    before_ms := before_ms + piece_ms;
    cursor_at := boundary_at;
  end loop;

  if p_action = 'pause' and timer.running_since is not null then
    update public.active_timers set pending_days = days_, running_since = null, accumulated_ms = duration_, revision = revision + 1
      where user_id = owner_id;
  elsif p_action = 'resume' and timer.running_since is null then
    update public.active_timers set running_since = now_at, revision = revision + 1
      where user_id = owner_id;
  elsif p_action = 'stop' then
    insert into public.time_entries
      (user_id, task, project_id, start_time, end_time, duration_ms, timer_group_id)
    select owner_id, timer.task, timer.project_id, (value->>'first')::timestamptz,
           (value->>'last')::timestamptz, (value->>'ms')::bigint, timer.timer_group_id
      from jsonb_each(days_);
    update public.active_timers
      set pending_days = '{}', stopped = true, running_since = null, accumulated_ms = duration_, revision = revision + 1
      where user_id = owner_id;
  else
    raise exception 'Esta acción no está disponible en el estado actual';
  end if;
end;
$$;

revoke all on function public.change_active_timer(text, uuid, bigint, text, uuid, uuid, text) from public, anon;
grant execute on function public.change_active_timer(text, uuid, bigint, text, uuid, uuid, text) to authenticated;
notify pgrst, 'reload schema';
