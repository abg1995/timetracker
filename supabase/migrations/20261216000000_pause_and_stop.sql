begin;
-- Stop existing timers first so no unsaved legacy intervals are lost.
lock table public.active_timers in access exclusive mode;
do $guard$
begin
  if exists (select 1 from public.active_timers where not stopped) then
    raise exception 'Detén todos los cronómetros activos o pausados antes de instalar';
  end if;
end;
$guard$;

alter table public.time_entries add column if not exists timer_group_id uuid;
alter table public.active_timers add column if not exists timer_group_id uuid;
create index if not exists time_entries_timer_group_idx
  on public.time_entries(user_id, (coalesce(timer_group_id, id)));

alter table public.active_timers add column if not exists pending_days jsonb not null default '{}';
alter table public.active_timers add column if not exists timer_zone text not null default 'UTC';
drop function if exists public.change_active_timer(text, uuid, bigint, text, uuid, uuid);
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

  if p_action = 'start' then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_zone) then
      raise exception 'Zona horaria desconocida';
    end if;
    now_at := clock_timestamp();
    if p_entry_id is not null then
      select * into entry from public.time_entries
        where id = p_entry_id and user_id = owner_id;
      if not found then
        raise exception 'El registro ya no está disponible';
      end if;
      group_ := coalesce(entry.timer_group_id, entry.id);
      select coalesce(sum(duration_ms), 0) into duration_
        from public.time_entries
        where user_id = owner_id and coalesce(timer_group_id, id) = group_;
      p_task := entry.task;
      p_project_id := entry.project_id;
    end if;

    if nullif(btrim(p_task), '') is null then
      raise exception 'Escribe la tarea primero';
    end if;
    if p_project_id is not null and not exists (
      select 1 from public.projects where id = p_project_id and user_id = owner_id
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
commit;
