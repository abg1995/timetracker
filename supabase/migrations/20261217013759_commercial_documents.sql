create table public.commercial_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check(kind in ('quote','proforma')),
  issued date not null,
  seq integer not null,
  number text not null,
  created_at timestamptz not null default now(),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  source text,
  status text not null default 'draft' check(status in ('draft','sent','accepted','rejected') and
    (kind='quote' or status in ('draft','sent'))),
  trashed boolean not null default false,
  unique(user_id,number),
  foreign key(user_id,source) references public.commercial_documents(user_id,number)
);
alter table public.commercial_documents enable row level security;
revoke all on public.commercial_documents from public,anon,authenticated;
grant select,insert(kind,issued,snapshot,source),update(status,trashed) on public.commercial_documents to authenticated;
create policy own_documents on public.commercial_documents for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create function public.assign_document_number() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,170));
  select coalesce(max(seq),0)+1 into new.seq from public.commercial_documents
    where user_id=new.user_id and kind=new.kind and extract(year from issued)=extract(year from new.issued);
  new.number:=(case new.kind when 'quote' then 'QUO-' else 'PRO-' end) ||
    to_char(new.issued,'YYYY') || '-' || lpad(new.seq::text,greatest(3,length(new.seq::text)),'0');
  return new;
end $$;
revoke all on function public.assign_document_number() from public,anon,authenticated;
create trigger assign_document_number before insert on public.commercial_documents
  for each row execute function public.assign_document_number();
