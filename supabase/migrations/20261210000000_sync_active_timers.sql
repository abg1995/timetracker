begin;

create table public.active_timers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  revision bigint not null default 0,
  task text not null,
  project_id uuid references public.projects(id) on delete set null,
  entry_id uuid,
  started_at timestamptz not null,
  running_since timestamptz,
  accumulated_ms bigint not null check (accumulated_ms >= 0),
  stopped boolean not null default false,
  check (not stopped or running_since is null)
);

alter table public.active_timers enable row level security;
revoke all on public.active_timers from public, anon, authenticated;
grant select on public.active_timers to authenticated;
create policy "Read own active timer" on public.active_timers
  for select to authenticated using (user_id = (select auth.uid()));

alter publication supabase_realtime add table public.active_timers;

create function public.get_active_timer()
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'server_now', clock_timestamp(),
    'timer', (
      select to_jsonb(t)
      from public.active_timers t
      where t.user_id = (select auth.uid()) and not t.stopped
    )
  );
$$;

create function public.change_active_timer(
  p_action text,
  p_session_id uuid default null,
  p_revision bigint default null,
  p_task text default null,
  p_project_id uuid default null,
  p_entry_id uuid default null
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
  duration_ bigint;
begin
  if owner_id is null then
    raise exception 'Debes iniciar sesión';
  end if;

  if p_action = 'start' then
    now_at := clock_timestamp();
    if p_entry_id is not null then
      select * into entry from public.time_entries
        where id = p_entry_id and user_id = owner_id;
      if not found then
        raise exception 'El registro ya no está disponible';
      end if;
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
      (user_id, session_id, task, project_id, entry_id, started_at, running_since, accumulated_ms)
    values
      (owner_id, gen_random_uuid(), p_task, p_project_id, p_entry_id,
       coalesce(entry.start_time, now_at), now_at, greatest(0, coalesce(entry.duration_ms, 0)))
    on conflict (user_id) do update
      set session_id = excluded.session_id, revision = active.revision + 1,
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
    duration_ := duration_ + greatest(0, floor(extract(epoch from (now_at - timer.running_since)) * 1000)::bigint);
  end if;

  if p_action = 'pause' and timer.running_since is not null then
    update public.active_timers set running_since = null, accumulated_ms = duration_, revision = revision + 1
      where user_id = owner_id;
  elsif p_action = 'resume' and timer.running_since is null then
    update public.active_timers set running_since = now_at, revision = revision + 1
      where user_id = owner_id;
  elsif p_action = 'stop' then
    if duration_ > 0 then
      if timer.entry_id is not null then
        update public.time_entries
          set duration_ms = duration_, end_time = timer.started_at + duration_ * interval '1 millisecond'
          where id = timer.entry_id and user_id = owner_id;
      end if;
      if timer.entry_id is null or not found then
        insert into public.time_entries (user_id, task, project_id, start_time, end_time, duration_ms)
          values (owner_id, timer.task, timer.project_id, timer.started_at,
                  timer.started_at + duration_ * interval '1 millisecond', duration_);
      end if;
    end if;
    update public.active_timers
      set stopped = true, running_since = null, accumulated_ms = duration_, revision = revision + 1
      where user_id = owner_id;
  else
    raise exception 'Esta acción no está disponible en el estado actual';
  end if;
end;
$$;

revoke all on function public.get_active_timer() from public, anon;
revoke all on function public.change_active_timer(text, uuid, bigint, text, uuid, uuid) from public, anon;
grant execute on function public.get_active_timer() to authenticated;
grant execute on function public.change_active_timer(text, uuid, bigint, text, uuid, uuid) to authenticated;

commit;
